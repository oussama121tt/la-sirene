import { NestFastifyApplication } from '@nestjs/platform-fastify';
import request from 'supertest';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createClient, createUser } from './admin-helpers.js';
import { resetCatalog } from './catalog-reset.js';
import { createTestApp } from './create-test-app.js';

const ADMIN = '/api/admin/categories';

describe('Catégories (e2e)', () => {
  let app: NestFastifyApplication;
  let prisma: PrismaService;
  let admin: Awaited<ReturnType<typeof createClient>>;
  let adminId: string;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    await prisma.adminUser.deleteMany();
    const user = await createUser(prisma, 'ADMIN');
    adminId = user.id;
    admin = await createClient(app);
    await admin.login(user.email).expect(200);
  });

  beforeEach(async () => {
    await resetCatalog(prisma);
    await prisma.auditLog.deleteMany();
  });

  afterAll(async () => {
    await resetCatalog(prisma);
    await app.close();
  });

  // Méthodes qui modifient : cookie, Origin et jeton CSRF.
  const send = (method: 'patch' | 'delete', url: string) =>
    admin.agent[method](url)
      .set('Origin', 'http://localhost:3002')
      .set('X-CSRF-Token', admin.csrfToken);

  const create = (body: object) => admin.post(ADMIN).send(body);

  async function add(name: string, extra: object = {}) {
    const res = await create({ name, type: 'TECHNIQUE', ...extra }).expect(201);
    return res.body as { id: string; slug: string; position: number };
  }

  const tree = async () => (await admin.get(ADMIN).expect(200)).body;
  const shop = async () =>
    (await request(app.getHttpServer()).get('/api/categories').expect(200))
      .body;

  async function addProduct(categoryId: string) {
    await prisma.product.create({
      data: {
        slug: 'produit-test',
        name: 'Produit test',
        brand: { create: { name: 'Marque test', slug: 'marque-test' } },
        categories: { create: { categoryId } },
      },
    });
  }

  it('crée une famille avec ses caractéristiques, dans une seule transaction', async () => {
    const created = await create({
      name: 'Cannes',
      type: 'FAMILY',
      intro: 'Toutes les cannes',
      attributes: [
        {
          label: 'Longueur',
          type: 'NUMBER',
          level: 'VARIANT',
          unit: 'm',
          decimals: 2,
          filterable: true,
        },
        {
          label: 'Matériau',
          type: 'SELECT',
          level: 'PRODUCT',
          options: [{ label: 'Carbone' }, { label: 'Verre' }],
        },
      ],
    }).expect(201);
    const rows = await prisma.attributeDefinition.findMany({
      where: { categoryId: created.body.id },
      orderBy: { position: 'asc' },
    });
    expect(rows.map((r) => [r.key, r.type, r.level, r.position])).toEqual([
      ['longueur', 'NUMBER', 'VARIANT', 0],
      ['materiau', 'SELECT', 'PRODUCT', 1],
    ]);
    expect(rows[0]).toMatchObject({ unit: 'm', decimals: 2, filterable: true });
  });

  it('annule la catégorie si une caractéristique est refusée', async () => {
    const before = await prisma.category.count();
    const res = await create({
      name: 'Moulinets',
      type: 'FAMILY',
      attributes: [
        { label: 'Taille', type: 'NUMBER', level: 'VARIANT' },
        { label: 'Taille', type: 'TEXT', level: 'VARIANT' },
        { label: 'X', type: 'SELECT', level: 'PRODUCT' },
      ],
    }).expect(400);
    expect(Object.keys(res.body.errors)).toEqual(
      expect.arrayContaining(['attributes.2.label']),
    );
    const dup = await create({
      name: 'Moulinets',
      type: 'FAMILY',
      attributes: [
        { label: 'Taille', type: 'NUMBER', level: 'VARIANT' },
        { label: 'Taille', type: 'TEXT', level: 'VARIANT' },
      ],
    }).expect(409);
    expect(dup.body.errors).toHaveProperty('attributes.1.label');
    expect(await prisma.category.count()).toBe(before);
    expect(await prisma.attributeDefinition.count()).toBe(0);
    // Une technique n'a pas de caractéristiques.
    const technique = await create({
      name: 'Egging',
      type: 'TECHNIQUE',
      attributes: [{ label: 'Taille', type: 'NUMBER', level: 'VARIANT' }],
    }).expect(400);
    expect(technique.body.errors.attributes).toContain('familles');
  });

  it('crée, lit, modifie et supprime', async () => {
    const created = await add("  Pêche à l'anglaise ", { intro: 'Texte' });
    expect(created).toMatchObject({
      name: "Pêche à l'anglaise",
      slug: 'peche-a-l-anglaise',
      intro: 'Texte',
      isActive: true,
      position: 0,
    });

    const updated = await send('patch', `${ADMIN}/${created.id}`)
      .send({ name: 'Anglaise', intro: null, isActive: false })
      .expect(200);
    // Le slug ne bouge pas quand on renomme.
    expect(updated.body).toMatchObject({
      name: 'Anglaise',
      slug: 'peche-a-l-anglaise',
      intro: null,
      isActive: false,
    });
    await send('patch', `${ADMIN}/${created.id}`)
      .send({ slug: 'anglaise' })
      .expect(200);
    expect(await tree()).toMatchObject([
      {
        name: 'Anglaise',
        slug: 'anglaise',
        productCount: 0,
        publishedProductCount: 0,
        children: [],
      },
    ]);

    await send('delete', `${ADMIN}/${created.id}`).expect(204);
    expect(await tree()).toEqual([]);
    await send('delete', `${ADMIN}/${created.id}`).expect(404);
  });

  it('trie par type puis position, en arbre, avec les produits', async () => {
    const cannes = await add('Cannes', { type: 'FAMILY' });
    const surf = await add('Surfcasting');
    await add('Spinning');
    await add('Bord', { parentId: surf.id });
    await addProduct(cannes.id);

    expect(await tree()).toMatchObject([
      { name: 'Surfcasting', children: [{ name: 'Bord' }] },
      { name: 'Spinning', children: [] },
      { name: 'Cannes', productCount: 1, publishedProductCount: 0 },
    ]);
  });

  it('compte les produits publiés des sous-catégories dans leur parent', async () => {
    const family = await add('Famille avertissement', { type: 'FAMILY' });
    const child = await add('Sous-famille avertissement', {
      type: 'FAMILY',
      parentId: family.id,
    });
    await prisma.product.create({
      data: {
        name: 'Produit publié',
        slug: 'produit-publie-famille',
        status: 'ACTIVE',
        categories: { create: { categoryId: child.id } },
        variants: {
          create: { sku: 'PUBLI-CAT-1', label: 'Unique', price: '10.000' },
        },
      },
    });

    expect(await tree()).toMatchObject([
      {
        name: 'Famille avertissement',
        publishedProductCount: 1,
        children: [
          { name: 'Sous-famille avertissement', publishedProductCount: 1 },
        ],
      },
    ]);
  });

  it('ajoute un suffixe au slug généré déjà pris', async () => {
    await add('Accessoires');
    const other = await add('Accessoires', { type: 'FAMILY' });
    expect(other.slug).toBe('accessoires-2');
  });

  it('refuse un nom en double au même niveau', async () => {
    const parent = await add('Pêche');
    const res = await create({ name: 'peche', type: 'TECHNIQUE' }).expect(409);
    expect(res.body.errors.name).toBe(
      'Une catégorie porte déjà ce nom à ce niveau.',
    );
    // Autre niveau ou autre type : accepté.
    await add('Pêche', { parentId: parent.id });
    await add('Pêche', { type: 'FAMILY' });
  });

  it('refuse un slug demandé déjà utilisé', async () => {
    await add('Surfcasting');
    const res = await create({
      name: 'Autre',
      type: 'TECHNIQUE',
      slug: 'surfcasting',
    }).expect(409);
    expect(res.body.errors.slug).toBeDefined();
  });

  it('valide les champs et nomme chacun', async () => {
    const res = await create({
      name: 'A',
      type: 'PROMO',
      slug: 'Pas Valide',
      intro: 'x'.repeat(1001),
      position: 3,
    }).expect(400);
    expect(Object.keys(res.body.errors).sort()).toEqual(
      ['intro', 'name', 'position', 'slug', 'type'].sort(),
    );
    await create({ name: 'x'.repeat(61), type: 'FAMILY' }).expect(400);
    const category = await add('Valide');
    await send('patch', `${ADMIN}/${category.id}`)
      .send({ name: null })
      .expect(400);
  });

  it('refuse un troisième niveau et un parent d’un autre type', async () => {
    const root = await add('Racine');
    const child = await add('Enfant', { parentId: root.id });
    const other = await add('Autre');

    const third = await create({
      name: 'Petit-enfant',
      type: 'TECHNIQUE',
      parentId: child.id,
    }).expect(400);
    expect(third.body.errors.parentId).toContain('deux niveaux');
    await create({
      name: 'Mélange',
      type: 'FAMILY',
      parentId: root.id,
    }).expect(400);

    // Par déplacement non plus.
    await send('patch', `${ADMIN}/${root.id}`)
      .send({ parentId: other.id })
      .expect(400);
    await send('patch', `${ADMIN}/${other.id}`)
      .send({ parentId: other.id })
      .expect(400);
    await send('patch', `${ADMIN}/${root.id}`)
      .send({ type: 'FAMILY' })
      .expect(400);
  });

  it('refuse (409) de supprimer une catégorie avec produits ou enfants', async () => {
    const parent = await add('Parent');
    const child = await add('Enfant', { parentId: parent.id });
    await addProduct(child.id);

    const withChildren = await send('delete', `${ADMIN}/${parent.id}`).expect(
      409,
    );
    expect(withChildren.body.message).toContain('1 sous-catégorie');
    expect(withChildren.body.message).toContain('désactiver');
    const withProducts = await send('delete', `${ADMIN}/${child.id}`).expect(
      409,
    );
    expect(withProducts.body.message).toContain('elle contient 1 produit.');
    expect(await prisma.category.count()).toBe(2);
  });

  it('refuse (409) de supprimer une catégorie avec des attributs', async () => {
    const category = await add('Avec attributs');
    await prisma.attributeDefinition.createMany({
      data: ['longueur', 'puissance'].map((key) => ({
        categoryId: category.id,
        key,
        label: key,
        type: 'NUMBER' as const,
      })),
    });

    const res = await send('delete', `${ADMIN}/${category.id}`).expect(409);
    expect(res.body.message).toContain(
      'elle contient 2 définitions d’attributs.',
    );
    expect(await prisma.attributeDefinition.count()).toBe(2);
    // La base le refuserait aussi (Restrict).
    await expect(
      prisma.category.delete({ where: { id: category.id } }),
    ).rejects.toThrow();
  });

  it('réordonne un niveau complet, en une fois', async () => {
    const a = await add('Aaa');
    const b = await add('Bbb');
    const c = await add('Ccc');
    const child = await add('Enfant', { parentId: a.id });

    await send('patch', `${ADMIN}/reorder`)
      .send({ ids: [c.id, a.id, b.id] })
      .expect(204);
    expect((await tree()).map((node: { name: string }) => node.name)).toEqual([
      'Ccc',
      'Aaa',
      'Bbb',
    ]);

    // Liste incomplète, mélange de niveaux, doublon : rien ne change.
    for (const ids of [
      [a.id, b.id],
      [a.id, b.id, c.id, child.id],
      [a.id, a.id, b.id],
    ]) {
      await send('patch', `${ADMIN}/reorder`).send({ ids }).expect(400);
    }
    expect((await tree())[0].name).toBe('Ccc');
  });

  it('ne crée pas de doublon avec des requêtes simultanées', async () => {
    const statuses = await Promise.all(
      Array.from({ length: 6 }, async () => {
        const res = await create({ name: 'Unique', type: 'TECHNIQUE' });
        return res.status;
      }),
    );
    expect(statuses.sort((a, b) => a - b)).toEqual([
      201, 409, 409, 409, 409, 409,
    ]);
  });

  it('l’API publique masque les inactives, sans compteurs, avec cache', async () => {
    const hidden = await add('Cachée', { isActive: false });
    await add('Sous cachée', { parentId: hidden.id });
    const visible = await add('Visible');
    await add('Enfant inactif', { parentId: visible.id, isActive: false });
    await add('Enfant actif', { parentId: visible.id });

    const res = await request(app.getHttpServer())
      .get('/api/categories')
      .expect(200);
    expect(res.headers['cache-control']).toBe(
      'public, max-age=60, stale-while-revalidate=300',
    );
    expect(res.body).toEqual([
      {
        type: 'TECHNIQUE',
        name: 'Visible',
        slug: 'visible',
        intro: null,
        imageUrl: null,
        productCount: 0,
        children: [
          {
            type: 'TECHNIQUE',
            name: 'Enfant actif',
            slug: 'enfant-actif',
            intro: null,
            imageUrl: null,
            productCount: 0,
            children: [],
          },
        ],
      },
    ]);
  });

  it('désactiver masque sans toucher aux produits', async () => {
    const category = await add('Avec produit');
    await addProduct(category.id);
    await send('patch', `${ADMIN}/${category.id}`)
      .send({ isActive: false })
      .expect(200);

    expect(await shop()).toEqual([]);
    expect(await prisma.productCategory.count()).toBe(1);
    expect(await prisma.product.count()).toBe(1);
  });

  it('écrit chaque opération dans AuditLog, avant et après', async () => {
    const a = await add('Aaa');
    const b = await add('Bbb');
    await send('patch', `${ADMIN}/${a.id}`).send({ name: 'Zzz' }).expect(200);
    await send('patch', `${ADMIN}/reorder`)
      .send({ ids: [b.id, a.id] })
      .expect(204);
    await send('delete', `${ADMIN}/${b.id}`).expect(204);

    const logs = await prisma.auditLog.findMany({
      orderBy: { createdAt: 'asc' },
    });
    expect(logs.map((log) => log.action)).toEqual([
      'CATEGORY_CREATED',
      'CATEGORY_CREATED',
      'CATEGORY_UPDATED',
      'CATEGORY_REORDERED',
      'CATEGORY_DELETED',
    ]);
    expect(
      logs.every((log) => log.actorId === adminId && log.entity === 'Category'),
    ).toBe(true);
    expect(logs[0].before).toBeNull();
    expect(logs[2]).toMatchObject({
      before: { name: 'Aaa' },
      after: { name: 'Zzz' },
    });
    expect(logs[3]).toMatchObject({
      entityId: 'TECHNIQUE',
      before: { ids: [a.id, b.id] },
      after: { ids: [b.id, a.id] },
    });
    expect(logs[4].before).toMatchObject({ name: 'Bbb' });
    expect(logs[4].after).toBeNull();
  });

  it('tous les rôles lisent ; seuls ADMIN et CATALOG écrivent', async () => {
    for (const [role, status] of [
      ['CATALOG', 200],
      ['PREPARATION', 403],
      ['SUPPORT', 403],
    ] as const) {
      const user = await createUser(prisma, role);
      const client = await createClient(app);
      await client.login(user.email).expect(200);
      await client.get(ADMIN).expect(200);
      await client
        .post(ADMIN)
        .send({ name: `Test ${role}`, type: 'TECHNIQUE' })
        .expect(status === 200 ? 201 : 403);
    }
    expect(await prisma.category.count()).toBe(1);
  });

  it('exige une session et le jeton CSRF', async () => {
    await request(app.getHttpServer()).get(ADMIN).expect(401);
    await admin.agent.post(ADMIN).send({ name: 'Sans jeton' }).expect(403);
  });
});
