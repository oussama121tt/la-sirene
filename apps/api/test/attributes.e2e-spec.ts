import { NestFastifyApplication } from '@nestjs/platform-fastify';
import { familyDefinitions } from '../src/attributes/definitions.js';
import { validateAttributeValues } from '../src/attributes/validate-values.js';
import request from 'supertest';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createClient, createUser } from './admin-helpers.js';
import { resetCatalog } from './catalog-reset.js';
import { adminClient } from './catalog-helpers.js';
import { createTestApp } from './create-test-app.js';

describe('Caractéristiques (e2e)', () => {
  let app: NestFastifyApplication;
  let prisma: PrismaService;
  let admin: Awaited<ReturnType<typeof adminClient>>;
  let cannes: string;
  let surf: string;
  let technique: string;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    admin = await adminClient(app);
  });

  beforeEach(async () => {
    await resetCatalog(prisma);
    await prisma.auditLog.deleteMany();
    const category = async (
      slug: string,
      type: 'FAMILY' | 'TECHNIQUE',
      parentId?: string,
    ) =>
      (
        await prisma.category.create({
          data: { name: slug, slug, type, parentId },
        })
      ).id;
    cannes = await category('cannes', 'FAMILY');
    surf = await category('cannes-surf', 'FAMILY', cannes);
    technique = await category('surfcasting', 'TECHNIQUE');
  });

  afterAll(async () => {
    await resetCatalog(prisma);
    await app.close();
  });

  const url = (id = cannes) => `/api/admin/categories/${id}/attributes`;
  const create = (body: object, id = cannes) =>
    admin
      .send('post', url(id))
      .send({ type: 'TEXT', level: 'PRODUCT', ...body });
  const add = async (label: string, extra: object = {}, id = cannes) =>
    (await create({ label, ...extra }, id).expect(201)).body;
  const patch = (attribute: string, body: object, id = cannes) =>
    admin.send('patch', `${url(id)}/${attribute}`).send(body);
  const remove = (attribute: string, id = cannes) =>
    admin.send('delete', `${url(id)}/${attribute}`);
  const list = async (id = cannes) =>
    (await admin.get(url(id)).expect(200)).body;

  const material = () =>
    add('Matériau', {
      type: 'SELECT',
      options: [{ label: 'Carbone' }, { label: 'Composite' }],
    });

  /** Un produit avec des valeurs sur lui-même et sur sa variante. */
  async function productWith(
    values: object,
    variantValues: object = {},
    categoryId = cannes,
    slug = 'p1',
  ) {
    await prisma.product.create({
      data: {
        slug,
        name: slug,
        attributes: values,
        brand: { create: { name: slug, slug } },
        categories: { create: { categoryId } },
        variants: {
          create: {
            sku: slug,
            label: slug,
            price: '1.000',
            attributes: variantValues,
          },
        },
      },
    });
  }

  it('crée chaque type, avec ses réglages', async () => {
    const number = await add("Nombre d'éléments", {
      type: 'NUMBER',
      unit: 'm',
      min: '0,5',
      max: '12',
      decimals: 2,
    });
    expect(number).toMatchObject({
      key: 'nombre_d_elements',
      min: 0.5,
      max: 12,
      decimals: 2,
      unit: 'm',
      options: [],
    });
    // Les réglages d'un autre type sont ignorés.
    const text = await add('Couleur', { unit: 'm', min: 1 });
    expect(text).toMatchObject({ unit: null, min: null, options: [] });
    expect((await material()).options).toEqual([
      { id: 'carbone', label: 'Carbone' },
      { id: 'composite', label: 'Composite' },
    ]);
    await add('Usages', {
      type: 'MULTISELECT',
      level: 'VARIANT',
      options: [{ label: 'Bord' }],
      filterable: true,
      required: true,
    });
    await add('Étanche', { type: 'BOOLEAN' });
    expect((await list()).attributes).toHaveLength(5);
  });

  it('génère la clé et ne la laisse jamais modifier', async () => {
    const first = await add('Poids de lancer');
    expect(first.key).toBe('poids_de_lancer');
    await create({ label: 'Autre', key: 'choisie' }).expect(400);
    await patch(first.id, { key: 'autre' }).expect(400);
    const renamed = await patch(first.id, { label: 'Lancer' }).expect(200);
    expect(renamed.body.key).toBe('poids_de_lancer');
    // L'ancien libellé redevient libre, mais pas la clé.
    expect((await add('Poids de lancer')).key).toBe('poids_de_lancer_2');
  });

  it('valide les champs', async () => {
    const errors = async (body: object) =>
      (await create({ label: 'Test', ...body }).expect(400)).body.errors;
    expect(Object.keys(await errors({ label: 'A' }))).toEqual(['label']);
    expect(
      await errors({ type: 'NUMBER', min: 'abc', decimals: 4 }),
    ).toHaveProperty('decimals');
    expect(await errors({ type: 'NUMBER', min: 10, max: 2 })).toHaveProperty(
      'max',
    );
    expect(await errors({ type: 'SELECT' })).toHaveProperty('options');
    expect(
      await errors({
        type: 'SELECT',
        options: [{ label: 'Bois' }, { label: 'bois' }],
      }),
    ).toHaveProperty('options');
    await add('Matériau');
    await create({ label: 'materiau' }).expect(409);
  });

  it('refuse une catégorie TECHNIQUE', async () => {
    const res = await create({ label: 'Longueur' }, technique).expect(400);
    expect(res.body.message).toContain('familles uniquement');
    await admin.get(url(technique)).expect(400);
    await admin.get(url('inconnue')).expect(404);
  });

  it('la sous-catégorie hérite du parent et ajoute les siennes', async () => {
    const parent = await add('Longueur');
    await add('Type de pied', {}, surf);
    const res = await list(surf);
    expect(res.category).toMatchObject({ parent: { name: 'cannes' } });
    expect(res.attributes).toMatchObject([
      { label: 'Longueur', inherited: true, inheritedFrom: 'cannes' },
      { label: 'Type de pied', inherited: false, inheritedFrom: null },
    ]);
    // L'héritée ne se modifie pas depuis l'enfant ; libellé et clé réservés.
    await patch(parent.id, { label: 'Volée' }, surf).expect(404);
    await remove(parent.id, surf).expect(404);
    await create({ label: 'longueur' }, surf).expect(409);
    await create({ label: 'Type de pied' }).expect(409);
  });

  it('empêche une catégorie de casser les caractéristiques', async () => {
    await add('Longueur');
    await prisma.category.update({
      where: { id: surf },
      data: { parentId: null },
    });
    const lures = (
      await prisma.category.create({
        data: { name: 'leurres', slug: 'leurres', type: 'FAMILY' },
      })
    ).id;
    await add('Nage', {}, lures);
    await add('Nage', {}, surf);
    const move = await admin
      .send('patch', `/api/admin/categories/${surf}`)
      .send({ parentId: lures })
      .expect(400);
    expect(move.body.errors.parentId).toContain('« Nage »');
    const type = await admin
      .send('patch', `/api/admin/categories/${lures}`)
      .send({ type: 'TECHNIQUE' })
      .expect(400);
    expect(type.body.errors.type).toContain('caractéristiques');
  });

  it('réordonne les caractéristiques propres', async () => {
    const a = await add('Aaa');
    const b = await add('Bbb');
    await admin
      .send('patch', `${url()}/reorder`)
      .send({ ids: [b.id, a.id] })
      .expect(204);
    expect(
      (await list()).attributes.map((x: { label: string }) => x.label),
    ).toEqual(['Bbb', 'Aaa']);
    await admin
      .send('patch', `${url()}/reorder`)
      .send({ ids: [a.id] })
      .expect(400);
  });

  it('refuse (409) de changer type ou niveau d’une caractéristique utilisée', async () => {
    const attribute = await material();
    // Utilisée par une variante d'un produit de la sous-catégorie.
    await productWith({}, { materiau: 'carbone' }, surf);
    const type = await patch(attribute.id, { type: 'TEXT' }).expect(409);
    expect(type.body.message).toBe(
      'Impossible de changer le type de « Matériau » : 1 produit l’utilise.',
    );
    await productWith({ materiau: 'composite' }, {}, cannes, 'p2');
    const level = await patch(attribute.id, { level: 'VARIANT' }).expect(409);
    expect(level.body.message).toBe(
      'Impossible de changer le niveau de « Matériau » : 2 produits l’utilisent.',
    );
    // Renommer reste permis.
    await patch(attribute.id, { label: 'Matière' }).expect(200);
  });

  it('refuse (409) de supprimer une caractéristique ou une option utilisée', async () => {
    const attribute = await material();
    const usages = await add('Usages', {
      type: 'MULTISELECT',
      options: [{ label: 'Bord' }, { label: 'Bateau' }],
    });
    await productWith({ materiau: 'carbone', usages: ['bord'] });

    const whole = await remove(attribute.id).expect(409);
    expect(whole.body.message).toBe(
      'Impossible de supprimer « Matériau » : 1 produit l’utilise.',
    );
    const option = await patch(attribute.id, {
      options: [{ id: 'composite', label: 'Composite' }],
    }).expect(409);
    expect(option.body.message).toBe(
      'Impossible de retirer l’option « Carbone » : 1 produit l’utilise.',
    );
    await patch(usages.id, {
      options: [{ id: 'bateau', label: 'Bateau' }],
    }).expect(409);

    // Renommer, réordonner et retirer une option libre : permis.
    const renamed = await patch(attribute.id, {
      options: [{ id: 'carbone', label: 'Carbone haut module' }],
    }).expect(200);
    expect(renamed.body.options).toEqual([
      { id: 'carbone', label: 'Carbone haut module' },
    ]);
    await patch(attribute.id, {
      options: [{ id: 'inventee', label: 'Inventée' }],
    }).expect(400);

    await prisma.product.deleteMany();
    await remove(attribute.id).expect(204);
  });

  it('fournit les définitions d’une famille, parent compris', async () => {
    await add('Longueur', {
      type: 'NUMBER',
      level: 'VARIANT',
      unit: 'm',
      decimals: 2,
      required: true,
    });
    await add('Pied', {}, surf);
    const definitions = await familyDefinitions(prisma, surf);
    expect(definitions.map((d) => d.key)).toEqual(['longueur', 'pied']);
    expect(
      validateAttributeValues(definitions, 'VARIANT', { longueur: '4,20' }),
    ).toEqual({ values: { longueur: 4.2 }, errors: {} });
    expect(validateAttributeValues(definitions, 'VARIANT', {}).errors).toEqual({
      longueur: 'Champ obligatoire.',
    });
  });

  it.each([
    ['le minimum relevé', { min: 4.5 }, '1 produit a'],
    ['le maximum baissé', { max: 4 }, '2 produits ont'],
    ['moins de décimales', { decimals: 1 }, '1 produit a'],
  ])(
    'refuse (409) %s quand des valeurs ne passeraient plus',
    async (_, change, count) => {
      const length = await add('Longueur', {
        type: 'NUMBER',
        level: 'VARIANT',
        min: 1,
        max: 10,
        decimals: 2,
      });
      await productWith({}, { longueur: 4.25 });
      await productWith({}, { longueur: 5 }, surf, 'p2');

      const res = await patch(length.id, change).expect(409);
      expect(res.body.message).toBe(
        `Impossible de modifier « Longueur » : ${count} une valeur hors des nouvelles limites.`,
      );
      // Élargir reste possible.
      await patch(length.id, { min: 0, max: 20, decimals: 3 }).expect(200);
    },
  );

  it('accepte de resserrer des limites que les valeurs respectent', async () => {
    const weight = await add('Poids', { type: 'NUMBER', decimals: 2 });
    await productWith({ poids: 5 });
    await patch(weight.id, { min: 5, max: 5, decimals: 0 }).expect(200);
  });

  it('écrit chaque opération dans AuditLog', async () => {
    const a = await add('Aaa');
    const b = await add('Bbb');
    await patch(a.id, { label: 'Zzz' }).expect(200);
    await admin
      .send('patch', `${url()}/reorder`)
      .send({ ids: [b.id, a.id] })
      .expect(204);
    await remove(b.id).expect(204);
    const logs = await prisma.auditLog.findMany({
      orderBy: { createdAt: 'asc' },
    });
    expect(logs.map((log) => log.action)).toEqual([
      'ATTRIBUTE_CREATED',
      'ATTRIBUTE_CREATED',
      'ATTRIBUTE_UPDATED',
      'ATTRIBUTES_REORDERED',
      'ATTRIBUTE_DELETED',
    ]);
    expect(logs[2]).toMatchObject({
      actorId: admin.id,
      before: { label: 'Aaa' },
      after: { label: 'Zzz' },
    });
  });

  it('EMPLOYE : même accès que ADMIN ; sans CSRF : 403 ; sans session : 401', async () => {
    const user = await createUser(prisma, 'EMPLOYE');
    const client = await createClient(app);
    await client.login(user.email).expect(200);
    await client.get(url()).expect(200);
    await client
      .post(url())
      .send({ type: 'TEXT', level: 'PRODUCT', label: 'Employé' })
      .expect(201);
    await admin.agent.post(url()).send({ label: 'Test' }).expect(403);
    await request(app.getHttpServer()).get(url()).expect(401);
  });
});
