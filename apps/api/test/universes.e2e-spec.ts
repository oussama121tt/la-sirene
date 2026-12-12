// Univers (Pêche, Camping, Plongée) : administration, visibilité publique,
// rattachement des familles et des techniques.
import { NestFastifyApplication } from '@nestjs/platform-fastify';
import request from 'supertest';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createClient, createUser } from './admin-helpers.js';
import { adminClient } from './catalog-helpers.js';
import { resetCatalog } from './catalog-reset.js';
import { createTestApp } from './create-test-app.js';

const PECHE = 'universe-peche';

describe('Univers (e2e)', () => {
  let app: NestFastifyApplication;
  let prisma: PrismaService;
  let admin: Awaited<ReturnType<typeof adminClient>>;

  const server = () => request(app.getHttpServer());
  const createUniverse = (name: string, extra: object = {}) =>
    admin.send('post', '/api/admin/universes').send({ name, ...extra });

  async function publishedProduct(slug: string, categoryId: string) {
    return prisma.product.create({
      data: {
        name: slug,
        slug,
        status: 'ACTIVE',
        categories: { create: { categoryId } },
        variants: {
          create: {
            sku: `SKU-${slug}`,
            price: '10.000',
            stock: 5,
            isActive: true,
            label: slug,
          },
        },
      },
    });
  }

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    admin = await adminClient(app);
  });
  beforeEach(async () => {
    await resetCatalog(prisma);
  });
  afterAll(async () => {
    await resetCatalog(prisma);
    await app.close();
  });

  it('Pêche existe d’office ; familles et techniques y sont rattachées par défaut', async () => {
    const family = await admin
      .send('post', '/api/admin/categories')
      .send({ name: 'Cannes', type: 'FAMILY' })
      .expect(201);
    const technique = await admin
      .send('post', '/api/admin/categories')
      .send({ name: 'Surfcasting', type: 'TECHNIQUE' })
      .expect(201);
    expect(family.body.universeId).toBe(PECHE);
    expect(technique.body.universeId).toBe(PECHE);
  });

  it('une famille choisit son univers ; une technique reste dans Pêche ; une sous-famille n’en a pas', async () => {
    const camping = (await createUniverse('Camping').expect(201)).body;
    expect(camping.slug).toBe('camping');
    const tents = await admin
      .send('post', '/api/admin/categories')
      .send({ name: 'Tentes', type: 'FAMILY', universeId: camping.id })
      .expect(201);
    expect(tents.body.universeId).toBe(camping.id);

    const sub = await admin
      .send('post', '/api/admin/categories')
      .send({
        name: 'Tentes 4 places',
        type: 'FAMILY',
        parentId: tents.body.id,
      })
      .expect(201);
    expect(sub.body.universeId).toBeNull();

    await admin
      .send('post', '/api/admin/categories')
      .send({ name: 'Palangre', type: 'TECHNIQUE', universeId: camping.id })
      .expect(400);
    await admin
      .send('post', '/api/admin/categories')
      .send({ name: 'Cuisine', type: 'FAMILY', universeId: 'inconnu' })
      .expect(400);

    // Changer l'univers d'une famille.
    const moved = await admin
      .send('patch', `/api/admin/categories/${tents.body.id}`)
      .send({ universeId: PECHE })
      .expect(200);
    expect(moved.body.universeId).toBe(PECHE);
  });

  it('seuls les univers actifs sont publics ; un univers inactif masque ses familles, produits et recherche', async () => {
    const plongee = (await createUniverse('Plongée').expect(201)).body;
    const masks = await prisma.category.create({
      data: {
        name: 'Masques',
        slug: 'masques',
        type: 'FAMILY',
        universeId: plongee.id,
      },
    });
    const fins = await prisma.category.create({
      data: {
        name: 'Palmes',
        slug: 'palmes',
        type: 'FAMILY',
        parentId: masks.id,
      },
    });
    await publishedProduct('masque-bleu', masks.id);
    await publishedProduct('palme-noire', fins.id);

    const list = (await server().get('/api/universes').expect(200)).body as {
      slug: string;
      families: { slug: string; productCount: number }[];
    }[];
    const open = list.find((u) => u.slug === 'plongee')!;
    expect(open.families).toEqual([
      expect.objectContaining({ slug: 'masques', productCount: 2 }),
    ]);
    await server().get('/api/universes/plongee').expect(200);
    expect(
      (await server().get('/api/products?universe=plongee').expect(200)).body
        .total,
    ).toBe(2);
    await server().get('/api/products/masque-bleu').expect(200);
    await server().get('/api/categories/masques').expect(200);

    await admin
      .send('patch', `/api/admin/universes/${plongee.id}`)
      .send({ isActive: false })
      .expect(200);

    expect(
      (
        (await server().get('/api/universes').expect(200)).body as {
          slug: string;
        }[]
      ).some((u) => u.slug === 'plongee'),
    ).toBe(false);
    await server().get('/api/universes/plongee').expect(404);
    await server().get('/api/products?universe=plongee').expect(404);
    await server().get('/api/categories/masques').expect(404);
    await server().get('/api/categories/palmes').expect(404);
    await server().get('/api/products/masque-bleu').expect(404);
    await server().get('/api/products/palme-noire').expect(404);
    const all = (await server().get('/api/products').expect(200)).body as {
      total: number;
    };
    expect(all.total).toBe(0);
    const tree = (await server().get('/api/categories').expect(200)).body as {
      slug: string;
    }[];
    expect(tree.some((c) => c.slug === 'masques')).toBe(false);
    const map = (await server().get('/api/sitemap').expect(200)).body as {
      products: { slug: string }[];
      categories: { slug: string }[];
      universes: { slug: string }[];
    };
    expect(map.products).toHaveLength(0);
    expect(map.categories.some((c) => c.slug === 'masques')).toBe(false);
    expect(map.universes.some((u) => u.slug === 'plongee')).toBe(false);
    // La recherche est réindexée par la boîte d'envoi : la file contient les produits.
    expect(await prisma.searchOutbox.count()).toBeGreaterThan(0);
  });

  it('Pêche ne peut être ni désactivée ni supprimée ; un univers non vide ne se supprime pas', async () => {
    await admin
      .send('patch', `/api/admin/universes/${PECHE}`)
      .send({ isActive: false })
      .expect(400);
    await admin.send('delete', `/api/admin/universes/${PECHE}`).expect(409);
    const camping = (await createUniverse('Camping').expect(201)).body;
    await prisma.category.create({
      data: {
        name: 'Tentes',
        slug: 'tentes',
        type: 'FAMILY',
        universeId: camping.id,
      },
    });
    await admin
      .send('delete', `/api/admin/universes/${camping.id}`)
      .expect(409);
    await prisma.category.deleteMany();
    await admin
      .send('delete', `/api/admin/universes/${camping.id}`)
      .expect(204);
  });

  it('valide les champs (liste blanche, doublon de slug) et garde l’ordre', async () => {
    await createUniverse('K').expect(400);
    await createUniverse('Camping', { isAdmin: true }).expect(400);
    await createUniverse('Camping', { slug: 'Mauvais Slug' }).expect(400);
    const a = (await createUniverse('Camping').expect(201)).body;
    const b = (await createUniverse('Plongée').expect(201)).body;
    await createUniverse('Camping 2', { slug: 'camping' }).expect(409);
    await admin
      .send('patch', '/api/admin/universes/reorder')
      .send({ ids: [b.id, PECHE, a.id] })
      .expect(204);
    const names = (
      (await admin.get('/api/admin/universes').expect(200)).body as {
        name: string;
      }[]
    ).map((u) => u.name);
    expect(names).toEqual(['Plongée', 'Pêche', 'Camping']);
    await admin
      .send('patch', '/api/admin/universes/reorder')
      .send({ ids: [a.id] })
      .expect(400);
  });

  it('la lecture publique ne montre aucun champ interne', async () => {
    await createUniverse('Camping').expect(201);
    const [first] = (await server().get('/api/universes').expect(200)).body;
    expect(Object.keys(first).sort()).toEqual(
      [
        'families',
        'image',
        'intro',
        'name',
        'productCount',
        'slug',
        'techniques',
      ].sort(),
    );
  });

  it('les écritures exigent une session et le jeton CSRF', async () => {
    await server().get('/api/admin/universes').expect(401);
    await server()
      .post('/api/admin/universes')
      .send({ name: 'Camping' })
      .expect((res) => {
        expect([401, 403]).toContain(res.status);
      });
    const user = await createUser(prisma, 'EMPLOYE');
    const employee = await createClient(app);
    await employee.login(user.email).expect(200);
    await employee.get('/api/admin/universes').expect(200);
  });
});
