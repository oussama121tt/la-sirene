import { NestFastifyApplication } from '@nestjs/platform-fastify';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import pg from 'pg';
import sharp from 'sharp';
import { Prisma } from '../src/generated/prisma/client.js';
import type { AdminRole } from '../src/generated/prisma/client.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createClient, createUser, ORIGIN } from './admin-helpers.js';
import { resetCatalog } from './catalog-reset.js';
import { adminClient } from './catalog-helpers.js';
import { createTestApp } from './create-test-app.js';

const BASE = '/api/admin/products';
const STALE =
  'Ce produit a été modifié par quelqu’un d’autre. Rechargez la page.';
// Codes-barres à clé de contrôle exacte.
const EAN13 = '4006381333931';
const EAN8 = '96385074';

interface Variant {
  id: string;
  sku: string;
  ean: string | null;
  label: string;
  price: string | null;
  compareAtPrice: string | null;
  costPrice?: string | null;
  stock: number;
  position: number;
}

interface Detail {
  id: string;
  name: string;
  slug: string;
  status: string;
  updatedAt: string;
  attributes: Record<string, unknown>;
  family: { id: string };
  techniques: { id: string }[];
  definitions: { product: { key: string }[]; variant: { key: string }[] };
  variants: Variant[];
  images: { id: string; urls: Record<string, string> }[];
}

type Method = 'post' | 'put' | 'patch' | 'delete';
type Client = Awaited<ReturnType<typeof createClient>>;

describe('Produits (e2e)', () => {
  let app: NestFastifyApplication;
  let prisma: PrismaService;
  let admin: Awaited<ReturnType<typeof adminClient>>;
  const others = {} as Record<Exclude<AdminRole, 'ADMIN'>, Client>;
  let cannes: string;
  let surfCannes: string;
  let moulinets: string;
  let surfcasting: string;
  let spinning: string;
  let brand: string;
  let picture: Buffer;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    admin = await adminClient(app);
    for (const role of ['CATALOG', 'PREPARATION', 'SUPPORT'] as const) {
      const user = await createUser(prisma, role);
      others[role] = await createClient(app);
      await others[role].login(user.email).expect(200);
    }
    picture = await sharp({
      create: { width: 60, height: 40, channels: 3, background: '#0d7b95' },
    })
      .jpeg()
      .toBuffer();
  });

  beforeEach(async () => {
    await resetCatalog(prisma);
    await prisma.auditLog.deleteMany();
    const category = async (
      name: string,
      slug: string,
      type: 'FAMILY' | 'TECHNIQUE',
      parentId?: string,
    ) =>
      (await prisma.category.create({ data: { name, slug, type, parentId } }))
        .id;
    cannes = await category('Cannes', 'cannes', 'FAMILY');
    surfCannes = await category('Cannes surf', 'surf', 'FAMILY', cannes);
    moulinets = await category('Moulinets', 'moulinets', 'FAMILY');
    surfcasting = await category('Surfcasting', 'surfcasting', 'TECHNIQUE');
    spinning = await category('Spinning', 'spinning', 'TECHNIQUE');
    brand = (
      await prisma.brand.create({ data: { name: 'Marque', slug: 'marque' } })
    ).id;
    await prisma.attributeDefinition.createMany({
      data: [
        {
          categoryId: cannes,
          key: 'longueur',
          label: 'Longueur',
          type: 'NUMBER',
          level: 'VARIANT',
          unit: 'm',
          decimals: 2,
          required: true,
          position: 0,
        },
        {
          categoryId: cannes,
          key: 'puissance',
          label: 'Puissance',
          type: 'NUMBER',
          level: 'VARIANT',
          unit: 'g',
          position: 1,
        },
        {
          categoryId: cannes,
          key: 'materiau',
          label: 'Matériau',
          type: 'SELECT',
          level: 'PRODUCT',
          options: [{ id: 'carbone', label: 'Carbone' }],
          required: true,
          position: 2,
        },
        {
          categoryId: surfCannes,
          key: 'pied',
          label: 'Pied',
          type: 'TEXT',
          level: 'PRODUCT',
          position: 0,
        },
      ],
    });
  });

  afterAll(async () => {
    await resetCatalog(prisma);
    await app.close();
  });

  const send = (client: Client, method: Method, url: string) =>
    client.agent[method](url)
      .set('Origin', ORIGIN)
      .set('X-CSRF-Token', client.csrfToken);

  const body = (extra: object = {}) => ({
    name: 'Canne de pêche',
    categoryIds: [cannes, surfcasting],
    variants: [{ price: '125.500', attributes: { longueur: '4,20' } }],
    ...extra,
  });
  const post = (extra: object = {}, client: Client = admin) =>
    send(client, 'post', BASE).send(body(extra));
  const create = async (extra: object = {}): Promise<Detail> =>
    (await post(extra).expect(201)).body;
  const get = async (id: string, client: Client = admin): Promise<Detail> =>
    (await client.get(`${BASE}/${id}`).expect(200)).body;
  const patch = (product: Detail, data: object, client: Client = admin) =>
    send(client, 'patch', `${BASE}/${product.id}`).send({
      updatedAt: product.updatedAt,
      ...data,
    });
  const status = (product: Detail, value: string) =>
    send(admin, 'patch', `${BASE}/${product.id}/status`).send({
      updatedAt: product.updatedAt,
      status: value,
    });
  const addVariant = (product: Detail, data: object, client: Client = admin) =>
    send(client, 'post', `${BASE}/${product.id}/variants`).send({
      updatedAt: product.updatedAt,
      ...data,
    });
  const patchVariant = (
    product: Detail,
    variant: string,
    data: object,
    client: Client = admin,
  ) =>
    send(client, 'patch', `${BASE}/${product.id}/variants/${variant}`).send({
      updatedAt: product.updatedAt,
      ...data,
    });
  const removeVariant = (product: Detail, variant: string) =>
    send(
      admin,
      'delete',
      `${BASE}/${product.id}/variants/${variant}?updatedAt=${product.updatedAt}`,
    );
  const remove = (product: Detail) =>
    send(
      admin,
      'delete',
      `${BASE}/${product.id}?updatedAt=${product.updatedAt}`,
    );
  const addPhoto = async (product: Detail) => {
    await send(admin, 'post', `${BASE}/${product.id}/images`)
      .attach('files', picture, 'photo.jpg')
      .expect(201);
    return get(product.id);
  };
  /** Complet : photo, prix, caractéristiques obligatoires. */
  const publish = async (extra: object = {}) => {
    const product = await addPhoto(
      await create({ attributes: { materiau: 'carbone' }, ...extra }),
    );
    return (await status(product, 'ACTIVE').expect(200)).body as Detail;
  };
  /** « CAN-0042 » à partir du premier SKU d'un produit. */
  const base = (product: Detail) =>
    product.variants[0].sku.replace(/-\d+$/, '');

  const onDisk = (url: string) =>
    existsSync(resolve(process.env.UPLOAD_DIR!, url.replace('/media/', '')));

  describe('création', () => {
    it('crée une variante, avec slug, SKU et libellé proposés', async () => {
      const product = await create({ brandId: brand });

      expect(product).toMatchObject({
        name: 'Canne de pêche',
        slug: 'canne-de-peche',
        status: 'DRAFT',
        brand: { id: brand, name: 'Marque' },
        family: { id: cannes, name: 'Cannes' },
        techniques: [{ id: surfcasting }],
        variants: [
          {
            sku: expect.stringMatching(/^CAN-\d{4,}-1$/),
            label: '4,20 m',
            price: '125.500',
            attributes: { longueur: 4.2 },
            stock: 0,
            lowStockThreshold: 3,
            availability: 'OUT_OF_STOCK',
            availabilityStatus: 'OUT_OF_STOCK',
            isActive: true,
          },
        ],
      });
      const second = await create();
      expect(second.slug).toBe('canne-de-peche-2');
      // Le numéro du produit vient d'une séquence.
      const number = (p: Detail) => Number(p.variants[0].sku.split('-')[1]);
      expect(number(second)).toBe(number(product) + 1);
    });

    it('crée plusieurs variantes, dans l’ordre, sans marque', async () => {
      const product = await create({
        variants: [
          { attributes: { longueur: 4.2, puissance: 200 }, price: '10' },
          { attributes: { longueur: 4.5, puissance: 200 }, price: '12.5' },
          { sku: 'mon-sku', attributes: { longueur: 4.8 } },
        ],
      });

      expect(product).toMatchObject({ brand: null });
      expect(product.variants.map((v) => [v.sku, v.label, v.price])).toEqual([
        [`${base(product)}-1`, '4,20 m · 200 g', '10.000'],
        [`${base(product)}-2`, '4,50 m · 200 g', '12.500'],
        ['MON-SKU', '4,80 m', null],
      ]);
    });

    it('préfixe le SKU de la famille de premier niveau', async () => {
      const reel = await create({
        categoryIds: [moulinets],
        variants: [{}],
      });
      expect(reel.variants[0].sku).toMatch(/^MOU-\d{4,}-1$/);
      // Une sous-famille garde le préfixe de sa famille.
      const sub = await create({ categoryIds: [surfCannes], variants: [{}] });
      expect(sub.variants[0].sku).toMatch(/^CAN-\d{4,}-1$/);
    });

    it('accepte les EAN-13 et EAN-8, refuse une clé fausse', async () => {
      await create({
        variants: [
          { ean: EAN13, attributes: { longueur: 4 } },
          { ean: EAN8, attributes: { longueur: 5 } },
        ],
      });
      for (const ean of ['4006381333932', '123', 'abcdefghijklm']) {
        const res = await post({ variants: [{ ean }] }).expect(400);
        expect(res.body.errors['variants.0.ean']).toContain('EAN invalide');
      }
    });

    it('refuse un SKU ou un EAN déjà pris', async () => {
      await create({ variants: [{ sku: 'AB-1', ean: EAN13 }] });

      const sku = await post({ variants: [{ sku: 'ab-1' }] }).expect(409);
      expect(sku.body.errors['variants.0.sku']).toBe(
        'Ce SKU est déjà utilisé.',
      );
      const ean = await post({ variants: [{ ean: EAN13 }] }).expect(409);
      expect(ean.body.errors['variants.0.ean']).toBe(
        'Ce code-barres est déjà utilisé.',
      );
      await post({
        variants: [
          { sku: 'ZZ', attributes: { longueur: 1 } },
          { sku: 'ZZ', attributes: { longueur: 2 } },
        ],
      }).expect(409);
      expect(await prisma.product.count()).toBe(1);
    });

    it.each([
      ['un nom trop court', { name: 'A' }, 'name'],
      ['du HTML dans le nom', { name: 'Canne <b>' }, 'name'],
      [
        'du HTML dans la description',
        { description: '<p>Bonjour</p>' },
        'description',
      ],
      [
        'une description courte trop longue',
        { shortDescription: 'a'.repeat(301) },
        'shortDescription',
      ],
      [
        'une description trop longue',
        { description: 'a'.repeat(5001) },
        'description',
      ],
      ['aucune variante', { variants: [] }, 'variants'],
      ['une variante qui n’est pas un objet', { variants: [[{}]] }, 'variants'],
      ['un champ inconnu', { status: 'ACTIVE' }, 'status'],
    ])('refuse %s', async (_, extra, field) => {
      const res = await post(extra).expect(400);
      expect(res.body.errors).toHaveProperty(field);
    });

    it('garde les paragraphes, les listes et le signe « < »', async () => {
      const description = 'Poids < 5 g\r\n\r\n- un\r\n- deux';
      const res = await post({ description }).expect(201);
      expect(res.body.description).toBe('Poids < 5 g\n\n- un\n- deux');
    });
  });

  describe('prix', () => {
    it.each([
      ['nul', '0'],
      ['nul avec décimales', '0.000'],
      ['négatif', '-1.000'],
      ['au-delà de 100 000 DT', '100000.001'],
      ['à 4 décimales', '1.0001'],
      ['avec une virgule', '1,500'],
      ['en nombre JSON', 12.5],
    ])('refuse un prix %s', async (_, price) => {
      const res = await post({ variants: [{ price }] }).expect(400);
      expect(res.body.errors['variants.0.price']).toContain('montant positif');
    });

    it('exige un prix barré strictement supérieur', async () => {
      for (const compareAtPrice of ['9.999', '10.000']) {
        await post({
          variants: [{ price: '10.000', compareAtPrice }],
        }).expect(400);
      }
      await post({ variants: [{ compareAtPrice: '10' }] }).expect(400);

      const product = await create({
        variants: [{ price: '10.000', compareAtPrice: '10.001' }],
      });
      // En modification, contre le prix déjà enregistré.
      await patchVariant(product, product.variants[0].id, {
        price: '10.001',
      }).expect(400);
    });

    it('ne fait aucune erreur d’arrondi', async () => {
      const product = await create({
        variants: [
          { price: '0.100', attributes: { longueur: 1 } },
          { price: '0.200', attributes: { longueur: 2 } },
        ],
      });
      expect(product.variants.map((v) => v.price)).toEqual(['0.100', '0.200']);
      const { _sum } = await prisma.productVariant.aggregate({
        _sum: { price: true },
      });
      expect(_sum.price!.toFixed(3)).toBe('0.300');
      expect(new Prisma.Decimal('0.100').plus('0.200').equals('0.3')).toBe(
        true,
      );
      // 0.300 n'est pas « supérieur » à 0.100 + 0.200.
      await post({
        variants: [{ price: '0.300', compareAtPrice: '0.300' }],
      }).expect(400);
      expect(
        (await create({ variants: [{ price: '100000' }] })).variants[0],
      ).toMatchObject({ price: '100000.000' });
    });
  });

  describe('famille et caractéristiques', () => {
    it('exige exactement une famille', async () => {
      const two = await post({ categoryIds: [cannes, moulinets] }).expect(400);
      expect(two.body.errors.categoryIds).toBe(
        'Un produit n’a qu’une seule famille.',
      );
      for (const categoryIds of [[], [surfcasting, spinning]]) {
        const res = await post({ categoryIds }).expect(400);
        expect(res.body.errors.categoryIds).toBe('Choisissez une famille.');
      }
      await post({ categoryIds: [cannes, 'inconnue'] }).expect(400);

      const product = await create();
      await patch(product, { categoryIds: [cannes, surfCannes] }).expect(400);
    });

    it('valide les caractéristiques héritées du parent', async () => {
      const product = await create({
        categoryIds: [surfCannes],
        attributes: { materiau: 'carbone', pied: 'Vissé' },
      });
      expect(product.definitions.product.map((d) => d.key)).toEqual([
        'materiau',
        'pied',
      ]);
      expect(product.definitions.variant.map((d) => d.key)).toEqual([
        'longueur',
        'puissance',
      ]);
      const res = await post({
        categoryIds: [surfCannes],
        attributes: { materiau: 'bois' },
      }).expect(400);
      expect(res.body.errors['attributes.materiau']).toBe('Option inconnue.');
    });

    it('applique la fonction de validation à chaque niveau', async () => {
      const product = await post({
        attributes: { longueur: 4 },
        variants: [{ attributes: { longueur: '4,205', couleur: 'x' } }],
      }).expect(400);
      expect(product.body.errors['attributes.longueur']).toBe(
        'Cette caractéristique se saisit sur chaque variante.',
      );
      const res = await post({
        variants: [{ attributes: { longueur: '4,205', couleur: 'x' } }],
      }).expect(400);
      expect(res.body.errors).toMatchObject({
        'variants.0.attributes.longueur': '2 décimale(s) au maximum.',
        'variants.0.attributes.couleur': 'Caractéristique inconnue.',
      });
    });

    it('refuse deux variantes aux mêmes caractéristiques', async () => {
      const twins = [
        { attributes: { longueur: 4.2 } },
        { attributes: { longueur: '4,20' } },
      ];
      const res = await post({ variants: twins }).expect(409);
      expect(res.body.errors.variants).toContain('mêmes caractéristiques');

      const product = await create({
        variants: [
          { attributes: { longueur: 4.2 } },
          { attributes: { longueur: 4.5 } },
        ],
      });
      await addVariant(product, { attributes: { longueur: 4.5 } }).expect(409);
      await patchVariant(product, product.variants[1].id, {
        attributes: { longueur: 4.2 },
      }).expect(409);
    });

    it('au changement de famille, ne garde que ce qui y existe', async () => {
      const product = await create({
        categoryIds: [surfCannes],
        attributes: { materiau: 'carbone', pied: 'Vissé' },
      });
      const parent = (
        await patch(product, { categoryIds: [cannes] }).expect(200)
      ).body as Detail;
      expect(parent.attributes).toEqual({ materiau: 'carbone' });
      expect(parent.variants[0].label).toBe('4,20 m');

      const other = (
        await patch(parent, { categoryIds: [moulinets] }).expect(200)
      ).body as Detail;
      expect(other.attributes).toEqual({});
      expect(other.variants[0].label).toBe('');
    });

    it('protège la famille d’un produit côté catégories', async () => {
      await create({ categoryIds: [surfCannes] });
      const category = (id: string, data: object) =>
        send(admin, 'patch', `/api/admin/categories/${id}`).send(data);

      const type = await category(surfCannes, {
        type: 'TECHNIQUE',
        parentId: null,
      }).expect(400);
      expect(type.body.errors.type).toContain('contient 1 produit');
      // La longueur, héritée du parent, est saisie : la déplacer la perdrait.
      const moved = await category(surfCannes, { parentId: null }).expect(400);
      expect(moved.body.errors.parentId).toContain('utilisées par 1 produit');

      await prisma.product.deleteMany();
      await create({ categoryIds: [surfCannes], variants: [{}] });
      await category(surfCannes, { parentId: null }).expect(200);
    });
  });

  describe('publication', () => {
    it('refuse avec la liste des manques, puis accepte', async () => {
      const draft = await create({ variants: [{}] });

      const res = await status(draft, 'ACTIVE').expect(422);
      expect(res.body.message).toBe('Ce produit ne peut pas être publié.');
      // Sans déclinaison : ni « variante » ni SKU.
      expect(res.body.missing).toEqual([
        'Ajoutez au moins une photo.',
        '« Matériau » : Champ obligatoire.',
        'Prix de vente manquant.',
        '« Longueur » : Champ obligatoire.',
      ]);
      expect(res.body.details.map((d: { code: string }) => d.code)).toEqual([
        'photo',
        'product:materiau',
        `price:${draft.variants[0].id}`,
        `variant:${draft.variants[0].id}:longueur`,
      ]);

      let product = (
        await patch(draft, { attributes: { materiau: 'carbone' } }).expect(200)
      ).body as Detail;
      product = (
        await patchVariant(product, product.variants[0].id, {
          price: '99.000',
          attributes: { longueur: 4.2 },
        }).expect(200)
      ).body;
      product = await addPhoto(product);

      const active = await status(product, 'ACTIVE').expect(200);
      expect(active.body.status).toBe('ACTIVE');
    });

    it('refuse une valeur devenue invalide', async () => {
      const product = await addPhoto(
        await create({ attributes: { materiau: 'carbone' } }),
      );
      await prisma.attributeDefinition.updateMany({
        where: { key: 'materiau' },
        data: { options: [{ id: 'verre', label: 'Verre' }] },
      });
      const res = await status(product, 'ACTIVE').expect(422);
      expect(res.body.missing).toEqual(['« Matériau » : Option inconnue.']);
    });

    it('nomme la variante et son SKU quand il y en a plusieurs', async () => {
      const draft = await create({
        variants: [
          { attributes: { longueur: 1 } },
          { attributes: { longueur: 2 } },
        ],
      });
      const res = await status(draft, 'ACTIVE').expect(422);
      expect(res.body.missing).toContain(
        'Ajoutez au moins une variante active avec un prix.',
      );
      expect(res.body.missing).toContain(
        `Variante ${draft.variants[1].sku} : prix de vente manquant.`,
      );
    });

    it('propose de réactiver une variante unique désactivée', async () => {
      const draft = await create({ variants: [{ isActive: false }] });
      const res = await status(draft, 'ACTIVE').expect(422);
      expect(res.body.missing).toContain(
        'Ce produit est désactivé à la vente : réactivez-le.',
      );
    });

    it('ne montre aucun badge à un brouillon sans prix', async () => {
      await create({ name: 'Sans prix', variants: [{}] });
      await create({ name: 'Avec prix', variants: [{ price: '5' }] });
      const res = await admin.get(`${BASE}?sort=name`).expect(200);
      expect(
        res.body.items.map((item: { stockStatus: string | null }) => [
          item.stockStatus,
        ]),
      ).toEqual([['OUT'], [null]]);
      // Sans badge, il ne figure pas non plus dans les filtres de stock.
      for (const filter of ['lowStock', 'outOfStock']) {
        const found = await admin.get(`${BASE}?${filter}=true`).expect(200);
        expect(found.body.items.map((i: { name: string }) => i.name)).toEqual([
          'Avec prix',
        ]);
      }
    });

    it('ne laisse pas un produit publié devenir incomplet', async () => {
      const product = await publish();

      await patch(product, { attributes: {} }).expect(422);
      await patchVariant(product, product.variants[0].id, {
        price: null,
      }).expect(422);
      await patchVariant(product, product.variants[0].id, {
        isActive: false,
      }).expect(422);
      await addVariant(product, { attributes: { longueur: 5 } }).expect(422);
      const photo = await send(
        admin,
        'delete',
        `${BASE}/${product.id}/images/${product.images[0].id}`,
      ).expect(422);
      expect(photo.body.message).toContain('au moins une photo');
      // Rien n'a été écrit.
      expect(await get(product.id)).toEqual(product);
      await patch(product, { name: 'Nouveau nom' }).expect(200);
    });

    it('suit les transitions permises', async () => {
      const draft = await create();
      await status(draft, 'ARCHIVED').expect(409);

      let product = await publish();
      await status(product, 'DRAFT').expect(409);
      product = (await status(product, 'ARCHIVED').expect(200)).body;
      await status(product, 'ACTIVE').expect(409);
      expect((await status(product, 'DRAFT').expect(200)).body.status).toBe(
        'DRAFT',
      );
    });
  });

  describe('suppression', () => {
    it('efface un brouillon avec ses fichiers et son stock initial', async () => {
      const product = await addPhoto(
        await create({ variants: [{ initialStock: 4 }] }),
      );
      const urls = Object.values(product.images[0].urls);
      expect(urls.every(onDisk)).toBe(true);

      await remove(product).expect(204);

      expect(urls.some(onDisk)).toBe(false);
      expect(await prisma.product.count()).toBe(0);
      expect(await prisma.stockMovement.count()).toBe(0);
    });

    it('refuse un produit publié ou archivé', async () => {
      let product = await publish();
      await remove(product).expect(409);
      product = (await status(product, 'ARCHIVED').expect(200)).body;
      await remove(product).expect(409);
      expect(await prisma.product.count()).toBe(1);
    });

    it('conserve un historique de stock', async () => {
      const product = await create({ variants: [{ initialStock: 4 }] });
      await prisma.stockMovement.create({
        data: {
          variantId: product.variants[0].id,
          delta: -1,
          stockBefore: 4,
          stockAfter: 3,
          reason: 'SALE',
        },
      });
      const res = await remove(product).expect(409);
      expect(res.body.message).toContain('historique de stock');
    });

    it('refuse la dernière variante et une variante en stock', async () => {
      const single = await create();
      const last = await removeVariant(single, single.variants[0].id).expect(
        409,
      );
      expect(last.body.message).toContain('la dernière');

      const product = await create({
        variants: [
          { attributes: { longueur: 1 }, initialStock: 2 },
          { attributes: { longueur: 2 } },
        ],
      });
      const [stocked, empty] = product.variants;
      const res = await removeVariant(product, stocked.id).expect(409);
      expect(res.body.message).toContain('elle a 2 en stock');
      const after = await removeVariant(product, empty.id).expect(200);
      expect(after.body.variants).toHaveLength(1);
    });

    it('ne touche une variante que par son produit', async () => {
      const first = await create();
      const second = await create();
      const foreign = second.variants[0].id;

      await patchVariant(first, foreign, { price: '1' }).expect(404);
      await removeVariant(first, foreign).expect(404);
    });
  });

  it('crée un produit complet à trois variantes en un seul appel', async () => {
    const res = await post({
      shortDescription: 'Courte',
      brandId: brand,
      attributes: { materiau: 'carbone' },
      variants: [
        {
          price: '120.000',
          costPrice: '70.000',
          initialStock: 5,
          attributes: { longueur: '4,20' },
        },
        { price: '130.000', initialStock: 2, attributes: { longueur: '4,50' } },
        { price: '140.000', initialStock: 0, attributes: { longueur: '4,80' } },
      ],
    }).expect(201);
    const product = res.body as Detail;
    expect(product).toMatchObject({
      status: 'DRAFT',
      attributes: { materiau: 'carbone' },
      family: { id: cannes },
      techniques: [{ id: surfcasting }],
    });
    expect(product.variants.map((v) => [v.label, v.price, v.stock])).toEqual([
      ['4,20 m', '120.000', 5],
      ['4,50 m', '130.000', 2],
      ['4,80 m', '140.000', 0],
    ]);
    // Le stock initial est tracé, une fois par variante en stock.
    const movements = await prisma.stockMovement.findMany({
      where: { variantId: { in: product.variants.map((v) => v.id) } },
    });
    expect(movements.map((m) => m.delta).sort((a, b) => a - b)).toEqual([2, 5]);
  });

  it('refuse tout, champ par champ, si une variante est fausse', async () => {
    const before = await prisma.product.count();
    const res = await post({
      variants: [
        { price: '120.000', initialStock: 5, attributes: { longueur: '4,20' } },
        { price: 'abc', attributes: { longueur: '4,50' } },
        {
          price: '130.000',
          compareAtPrice: '100.000',
          attributes: { longueur: '4,80' },
        },
        { price: '130.000', attributes: { longueur: '4,20' } },
      ],
    }).expect(400);
    expect(Object.keys(res.body.errors)).toEqual(
      expect.arrayContaining(['variants.1.price']),
    );
    expect(await prisma.product.count()).toBe(before);

    // Erreurs de service : prix barré et déclinaison en double, par variante.
    const second = await post({
      variants: [
        { price: '120.000', attributes: { longueur: '4,20' } },
        {
          price: '130.000',
          compareAtPrice: '100.000',
          attributes: { longueur: '4,50' },
        },
      ],
    }).expect(400);
    expect(second.body.errors).toHaveProperty('variants.1.compareAtPrice');
    const third = await post({
      variants: [{ attributes: { longueur: 'x' } }],
    }).expect(400);
    expect(third.body.errors).toHaveProperty('variants.0.attributes.longueur');
    expect(await prisma.product.count()).toBe(before);
    expect(await prisma.stockMovement.count()).toBe(0);
  });

  it('duplique en brouillon, avec de nouveaux fichiers et SKU', async () => {
    const source = await publish({
      brandId: brand,
      shortDescription: 'Courte',
      variants: [
        {
          ean: EAN13,
          price: '50.000',
          compareAtPrice: '60.000',
          costPrice: '30.000',
          initialStock: 7,
          attributes: { longueur: 4.2 },
        },
        { price: '55.000', attributes: { longueur: 4.5 } },
      ],
    });

    const res = await send(
      admin,
      'post',
      `${BASE}/${source.id}/duplicate`,
    ).expect(201);
    const copy = res.body as Detail;

    expect(copy).toMatchObject({
      name: 'Canne de pêche (copie)',
      slug: 'canne-de-peche-copie',
      status: 'DRAFT',
      shortDescription: 'Courte',
      brand: { id: brand },
      family: { id: cannes },
      techniques: [{ id: surfcasting }],
      attributes: { materiau: 'carbone' },
    });
    expect(copy.variants).toMatchObject([
      {
        ean: null,
        stock: 0,
        price: '50.000',
        compareAtPrice: '60.000',
        costPrice: '30.000',
        label: '4,20 m',
      },
      { ean: null, stock: 0, price: '55.000', label: '4,50 m' },
    ]);
    const skus = source.variants.map((v) => v.sku);
    expect(copy.variants.some((v) => skus.includes(v.sku))).toBe(false);

    const urls = Object.values(copy.images[0].urls);
    expect(urls).not.toEqual(Object.values(source.images[0].urls));
    expect(urls.every(onDisk)).toBe(true);
    // Supprimer la copie laisse les fichiers de l'original.
    await remove(copy).expect(204);
    expect(urls.some(onDisk)).toBe(false);
    expect(Object.values(source.images[0].urls).every(onDisk)).toBe(true);
  });

  it('refuse (409) une modification faite sur une version dépassée', async () => {
    const product = await create();
    const fresh = await patch(product, { name: 'Premier' }).expect(200);
    expect(fresh.body.updatedAt).not.toBe(product.updatedAt);

    const stale = [
      patch(product, { name: 'Second' }),
      status(product, 'ACTIVE'),
      addVariant(product, { attributes: { longueur: 9 } }),
      patchVariant(product, product.variants[0].id, { price: '1' }),
      removeVariant(product, product.variants[0].id),
      remove(product),
    ];
    for (const request of stale) {
      expect((await request.expect(409)).body).toMatchObject({
        message: STALE,
        code: 'STALE',
      });
    }
    await send(admin, 'patch', `${BASE}/${product.id}`)
      .send({ name: 'Sans date' })
      .expect(400);

    // Deux envois simultanés de la même version : un seul passe.
    const current = fresh.body as Detail;
    const results = await Promise.all([
      patch(current, { name: 'Alpha' }),
      patch(current, { name: 'Bêta' }),
    ]);
    expect(results.map((res) => res.status).sort((a, b) => a - b)).toEqual([
      200, 409,
    ]);
  });

  it('réordonne les variantes', async () => {
    const product = await create({
      variants: [
        { attributes: { longueur: 1 } },
        { attributes: { longueur: 2 } },
      ],
    });
    const ids = product.variants.map((v) => v.id).reverse();
    const url = `${BASE}/${product.id}/variants/reorder`;
    const res = await send(admin, 'patch', url)
      .send({ updatedAt: product.updatedAt, ids })
      .expect(200);
    expect(res.body.variants.map((v: Variant) => v.id)).toEqual(ids);
    await send(admin, 'patch', url)
      .send({ updatedAt: res.body.updatedAt, ids: ids.slice(1) })
      .expect(400);
  });

  describe('rôles', () => {
    const withCost = { variants: [{ price: '10', costPrice: '6.000' }] };

    it('montre le prix d’achat à ADMIN seulement', async () => {
      const product = await create(withCost);
      expect(product.variants[0].costPrice).toBe('6.000');
      for (const role of ['CATALOG', 'PREPARATION', 'SUPPORT'] as const) {
        const seen = await get(product.id, others[role]);
        expect(seen.variants[0]).not.toHaveProperty('costPrice');
        expect(JSON.stringify(seen)).not.toContain('6.000');
        const list = await others[role].get(BASE).expect(200);
        expect(JSON.stringify(list.body)).not.toContain('6.000');
      }
    });

    it('refuse (403) un prix d’achat envoyé par CATALOG', async () => {
      const catalog = others.CATALOG;
      await post(withCost, catalog).expect(403);
      const product = (
        await post({ variants: [{ price: '10' }] }, catalog).expect(201)
      ).body as Detail;
      for (const costPrice of ['5', null]) {
        await patchVariant(
          product,
          product.variants[0].id,
          { costPrice },
          catalog,
        ).expect(403);
      }
      await addVariant(
        product,
        { costPrice: '5', attributes: { longueur: 9 } },
        catalog,
      ).expect(403);

      // Sa modification ne touche pas au prix d'achat déjà saisi.
      const other = await create(withCost);
      const res = await patchVariant(
        other,
        other.variants[0].id,
        { price: '11' },
        catalog,
      ).expect(200);
      expect(res.body.variants[0]).not.toHaveProperty('costPrice');
      expect((await get(other.id)).variants[0].costPrice).toBe('6.000');
    });

    it.each(['PREPARATION', 'SUPPORT'] as const)(
      '%s lit mais ne modifie rien',
      async (role) => {
        const client = others[role];
        const product = await create();
        const variant = product.variants[0].id;
        await get(product.id, client);
        await client.get(BASE).expect(200);

        await post({}, client).expect(403);
        await patch(product, { name: 'Non' }, client).expect(403);
        await patchVariant(product, variant, {}, client).expect(403);
        await addVariant(product, {}, client).expect(403);
        for (const [method, url] of [
          ['delete', `${BASE}/${product.id}`],
          ['post', `${BASE}/${product.id}/duplicate`],
          ['patch', `${BASE}/${product.id}/status`],
          ['patch', `${BASE}/${product.id}/variants/reorder`],
          ['delete', `${BASE}/${product.id}/variants/${variant}`],
        ] as const) {
          await send(client, method, url).expect(403);
        }
      },
    );

    it('refuse (401) sans session', async () => {
      const anonymous = await createClient(app);
      await anonymous.get(BASE).expect(401);
      await post({}, anonymous).expect(401);
    });
  });

  it('trace le stock initial, que PATCH ne peut pas changer', async () => {
    const product = await create({ variants: [{ initialStock: 5 }] });
    const variant = product.variants[0];
    expect(variant.stock).toBe(5);
    expect(await prisma.stockMovement.findMany()).toMatchObject([
      {
        variantId: variant.id,
        delta: 5,
        stockBefore: 0,
        stockAfter: 5,
        reason: 'ADJUSTMENT',
        motif: 'INITIAL',
        note: 'Stock initial',
        actorId: admin.id,
      },
    ]);
    for (const data of [{ stock: 50 }, { initialStock: 50 }]) {
      await patchVariant(product, variant.id, data).expect(400);
    }
    await patch(product, { stock: 50 }).expect(400);
    expect((await get(product.id)).variants[0].stock).toBe(5);

    const added = await addVariant(product, {
      attributes: { longueur: 9 },
      initialStock: 2,
    }).expect(201);
    expect(added.body.variants[1].stock).toBe(2);
    expect(await prisma.stockMovement.count()).toBe(2);
  });

  it('calcule la disponibilité : avec du stock, toujours en stock', async () => {
    const product = await create({
      variants: [
        {
          attributes: { longueur: 1 },
          initialStock: 3,
          availability: 'ON_ORDER',
        },
        { attributes: { longueur: 2 }, availability: 'INCOMING' },
        { attributes: { longueur: 3 }, availability: 'ON_ORDER' },
        { attributes: { longueur: 4 } },
      ],
    });
    expect(
      product.variants.map((v) => [
        (v as unknown as { availability: string }).availability,
        (v as unknown as { availabilityStatus: string }).availabilityStatus,
      ]),
    ).toEqual([
      ['ON_ORDER', 'IN_STOCK'],
      ['INCOMING', 'INCOMING'],
      ['ON_ORDER', 'ON_ORDER'],
      ['OUT_OF_STOCK', 'OUT_OF_STOCK'],
    ]);
    // « En stock » ne se choisit pas : il se calcule.
    await patchVariant(product, product.variants[0].id, {
      availability: 'IN_STOCK',
    }).expect(400);
  });

  describe('variante unique modifiée avec le produit', () => {
    it('enregistre les deux d’un seul envoi', async () => {
      const product = await create();
      const res = await patch(product, {
        name: 'Nouveau nom',
        defaultVariant: {
          price: '150.000',
          costPrice: '90.000',
          sku: 'a-1',
          attributes: { longueur: '5' },
        },
      }).expect(200);
      expect(res.body.name).toBe('Nouveau nom');
      expect(res.body.variants[0]).toMatchObject({
        price: '150.000',
        costPrice: '90.000',
        sku: 'A-1',
        label: '5,00 m',
      });
      await admin.get(`${BASE}?search=a-1`).expect(200);
    });

    it('n’enregistre rien si la variante est refusée', async () => {
      const product = await create();
      const res = await patch(product, {
        name: 'Nouveau nom',
        defaultVariant: { price: '10', compareAtPrice: '5' },
      }).expect(400);
      expect(res.body.errors).toHaveProperty(['defaultVariant.compareAtPrice']);
      const bad = await patch(product, {
        defaultVariant: { price: '1,5' },
      }).expect(400);
      expect(bad.body.errors).toHaveProperty(['defaultVariant.price']);
      expect(await get(product.id)).toEqual(product);
    });

    it('refuse le stock, plusieurs variantes et le prix d’achat de CATALOG', async () => {
      const product = await create();
      await patch(product, { defaultVariant: { stock: 3 } }).expect(400);
      await patch(
        product,
        { defaultVariant: { costPrice: '5' } },
        others.CATALOG,
      ).expect(403);
      const two = await create({
        variants: [
          { attributes: { longueur: 1 } },
          { attributes: { longueur: 2 } },
        ],
      });
      await patch(two, { defaultVariant: { price: '1' } }).expect(409);
    });
  });

  it('annonce ce qu’un changement de famille effacerait', async () => {
    const product = await create({
      categoryIds: [surfCannes],
      attributes: { materiau: 'carbone', pied: 'Vissé' },
    });
    const preview = (familyId: string) =>
      send(admin, 'post', `${BASE}/${product.id}/family-preview`).send({
        familyId,
      });

    expect((await preview(moulinets).expect(200)).body).toEqual({
      lost: ['Matériau : Carbone', 'Pied : Vissé', 'Longueur : 4,20 m'],
      blocked: null,
    });
    expect((await preview(cannes).expect(200)).body.lost).toEqual([
      'Pied : Vissé',
    ]);
    await preview(surfcasting).expect(400);
    // Rien n'a été écrit.
    expect(await get(product.id)).toEqual(product);

    const two = await create({
      variants: [
        { attributes: { longueur: 1 } },
        { attributes: { longueur: 2 } },
      ],
    });
    const blocked = await send(
      admin,
      'post',
      `${BASE}/${two.id}/family-preview`,
    )
      .send({ familyId: moulinets })
      .expect(200);
    expect(blocked.body.blocked).toContain('identiques');
  });

  describe('liste', () => {
    const list = async (query = '') =>
      (await admin.get(`${BASE}${query}`).expect(200)).body as {
        items: Record<string, unknown>[];
        total: number;
        page: number;
        pageSize: number;
      };
    const names = async (query: string) =>
      (await list(query)).items.map((item) => item.name);

    async function catalogue() {
      await publish({
        name: 'Canne pêche en mer',
        brandId: brand,
        categoryIds: [surfCannes, surfcasting],
        variants: [
          {
            sku: 'SURF-420',
            ean: EAN13,
            price: '200',
            initialStock: 20,
            attributes: { longueur: 4.2 },
          },
          {
            price: '250',
            initialStock: 2,
            attributes: { longueur: 4.5 },
          },
        ],
      });
      await create({
        name: 'Moulinet léger',
        categoryIds: [moulinets, spinning],
        variants: [{ price: '50' }],
      });
      await create({
        name: 'Canne enfant',
        variants: [{ price: '100', initialStock: 30 }],
      });
    }

    it('renvoie les informations de chaque ligne', async () => {
      await catalogue();
      const { items, total, page, pageSize } = await list('?search=mer');
      expect({ total, page, pageSize }).toEqual({
        total: 1,
        page: 1,
        pageSize: 25,
      });
      expect(items[0]).toMatchObject({
        name: 'Canne pêche en mer',
        status: 'ACTIVE',
        brand: { name: 'Marque' },
        family: { name: 'Cannes surf' },
        minPrice: '200.000',
        maxPrice: '250.000',
        totalStock: 22,
        variantCount: 2,
      });
      expect(items[0].image).toHaveProperty('urls');
      expect(items[0].stockStatus).toBe('LOW');
      expect(
        (await list('?sort=name')).items.map((i) => i.stockStatus),
      ).toEqual(['OK', 'LOW', 'OUT']);
    });

    it('pagine, et limite la page à 100', async () => {
      await catalogue();
      const second = await list('?pageSize=2&page=2&sort=name');
      expect(second).toMatchObject({ total: 3, page: 2, pageSize: 2 });
      expect(second.items.map((item) => item.name)).toEqual(['Moulinet léger']);
      expect((await list('?page=9')).items).toEqual([]);
      for (const query of ['?pageSize=101', '?page=0', '?sort=x', '?foo=1']) {
        await admin.get(`${BASE}${query}`).expect(400);
      }
    });

    it('cherche sans accents ni casse, par nom, SKU et EAN', async () => {
      await catalogue();
      for (const search of ['peche', 'PÊCHE', 'surf-420', EAN13, 'mer canne']) {
        expect(await names(`?search=${encodeURIComponent(search)}`)).toEqual([
          'Canne pêche en mer',
        ]);
      }
      expect(await names('?search=leger')).toEqual(['Moulinet léger']);
      for (const search of ['%25', '_', 'introuvable']) {
        expect(await names(`?search=${search}`)).toEqual([]);
      }
    });

    it('applique chaque filtre', async () => {
      await catalogue();
      const mer = 'Canne pêche en mer';
      const byName = async (query: string) =>
        (await names(query)).sort((a, b) => String(a).localeCompare(String(b)));
      expect(await byName('?status=ACTIVE')).toEqual([mer]);
      expect(await byName('?status=DRAFT')).toEqual([
        'Canne enfant',
        'Moulinet léger',
      ]);
      // La famille couvre ses sous-catégories.
      expect(await byName(`?familyId=${cannes}`)).toEqual([
        'Canne enfant',
        mer,
      ]);
      expect(await byName(`?familyId=${surfCannes}`)).toEqual([mer]);
      expect(await byName(`?techniqueId=${spinning}`)).toEqual([
        'Moulinet léger',
      ]);
      expect(await byName(`?brandId=${brand}`)).toEqual([mer]);
      expect(await byName('?lowStock=true')).toEqual([mer, 'Moulinet léger']);
      expect(await byName('?outOfStock=true')).toEqual(['Moulinet léger']);
    });

    it('trie par date, nom, prix et stock', async () => {
      await catalogue();
      const [mer, moulinet, enfant] = [
        'Canne pêche en mer',
        'Moulinet léger',
        'Canne enfant',
      ];
      expect(await names('')).toEqual([enfant, moulinet, mer]);
      expect(await names('?sort=name')).toEqual([enfant, mer, moulinet]);
      expect(await names('?sort=price')).toEqual([moulinet, enfant, mer]);
      expect(await names('?sort=price&order=desc')).toEqual([
        mer,
        enfant,
        moulinet,
      ]);
      expect(await names('?sort=stock')).toEqual([moulinet, mer, enfant]);
    });

    it('fait le même nombre de requêtes quelle que soit la page', async () => {
      for (let i = 0; i < 8; i++) {
        await create({ name: `Produit ${i}`, brandId: brand });
      }
      const count = async (pageSize: number) => {
        const spy = vi.spyOn(pg.Client.prototype, 'query');
        const { items } = await list(`?pageSize=${pageSize}`);
        const calls = spy.mock.calls.length;
        spy.mockRestore();
        expect(items).toHaveLength(pageSize);
        return calls;
      };
      const one = await count(1);
      expect(one).toBeGreaterThan(2);
      expect(await count(8)).toBe(one);
    });
  });

  it('écrit chaque opération dans AuditLog, avant et après', async () => {
    let product = await create({
      variants: [
        { price: '10', attributes: { longueur: 1 } },
        { price: '10', attributes: { longueur: 2 } },
      ],
    });
    const [first, second] = product.variants;
    product = (await patch(product, { name: 'Renommé' }).expect(200)).body;
    product = (
      await patchVariant(product, first.id, { price: '12' }).expect(200)
    ).body;
    product = (
      await addVariant(product, { attributes: { longueur: 3 } }).expect(201)
    ).body;
    product = (await removeVariant(product, second.id).expect(200)).body;
    product = (
      await send(admin, 'patch', `${BASE}/${product.id}/variants/reorder`)
        .send({
          updatedAt: product.updatedAt,
          ids: product.variants.map((v) => v.id).reverse(),
        })
        .expect(200)
    ).body;
    await send(admin, 'post', `${BASE}/${product.id}/duplicate`).expect(201);
    product = await addPhoto(
      (
        await patch(product, {
          attributes: { materiau: 'carbone' },
        }).expect(200)
      ).body,
    );
    // Les variantes sans prix empêcheraient la publication.
    for (const variant of product.variants.filter((v) => !v.price)) {
      product = (
        await patchVariant(product, variant.id, { price: '9' }).expect(200)
      ).body;
    }
    await status(product, 'ACTIVE').expect(200);
    await remove(await create()).expect(204);

    const logs = await prisma.auditLog.findMany({
      where: { entity: 'Product' },
      orderBy: { createdAt: 'asc' },
    });
    expect(new Set(logs.map((log) => log.action))).toEqual(
      new Set([
        'PRODUCT_CREATED',
        'PRODUCT_UPDATED',
        'VARIANT_UPDATED',
        'VARIANT_CREATED',
        'VARIANT_DELETED',
        'VARIANTS_REORDERED',
        'PRODUCT_DUPLICATED',
        'PRODUCT_IMAGES_ADDED',
        'PRODUCT_STATUS_CHANGED',
        'PRODUCT_DELETED',
      ]),
    );
    expect(logs.every((log) => log.actorId === admin.id)).toBe(true);
    const renamed = logs.find((log) => log.action === 'PRODUCT_UPDATED')!;
    // Seulement ce qui a changé.
    expect(renamed.before).toEqual({ name: 'Canne de pêche' });
    expect(renamed.after).toEqual({ name: 'Renommé' });
    expect(logs.find((log) => log.action === 'VARIANT_UPDATED')).toMatchObject({
      before: { price: '10.000' },
      after: { price: '12.000' },
    });
  });
});
