import { NestFastifyApplication } from '@nestjs/platform-fastify';
import request from 'supertest';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { resetCatalog } from './catalog-reset.js';
import { createTestApp } from './create-test-app.js';

const FORBIDDEN = new Set([
  'costPrice',
  'stock',
  'lowStockThreshold',
  'lowStockNotifiedAt',
  'outOfStockNotifiedAt',
  'ean',
  'stockMovements',
  'auditLog',
  'actorId',
  'userAgent',
  'ip',
  'createdBy',
  'updatedBy',
  'searchText',
]);
function assertPrivateKeysAbsent(value: unknown) {
  if (Array.isArray(value)) return value.forEach(assertPrivateKeysAbsent);
  if (value && typeof value === 'object') {
    for (const [key, child] of Object.entries(value)) {
      expect(FORBIDDEN.has(key)).toBe(false);
      assertPrivateKeysAbsent(child);
    }
  }
}

describe('Catalogue public (e2e)', () => {
  let app: NestFastifyApplication;
  let prisma: PrismaService;
  let family: string;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
  });
  beforeEach(async () => {
    await resetCatalog(prisma);
    const parent = await prisma.category.create({
      data: { name: 'Leurres', slug: 'leurres', type: 'FAMILY' },
    });
    family = parent.id;
    await prisma.category.create({
      data: { name: 'Jigs', slug: 'jigs', type: 'FAMILY', parentId: family },
    });
    const technique = await prisma.category.create({
      data: { name: 'Jigging', slug: 'jigging', type: 'TECHNIQUE' },
    });
    const brand = await prisma.brand.create({
      data: { name: 'Akami', slug: 'akami' },
    });
    const product = await prisma.product.create({
      data: {
        name: 'Jig Akami',
        slug: 'jig-akami',
        status: 'ACTIVE',
        brandId: brand.id,
        categories: {
          create: [{ categoryId: family }, { categoryId: technique.id }],
        },
        variants: {
          create: {
            sku: 'AKA-JIG-1',
            label: '80 g',
            price: '19.900',
            compareAtPrice: '24.900',
            stock: 3,
            lowStockThreshold: 3,
          },
        },
      },
    });
    await prisma.product.create({
      data: {
        name: 'Brouillon secret',
        slug: 'brouillon',
        status: 'DRAFT',
        brandId: brand.id,
        categories: { create: { categoryId: family } },
      },
    });
    void product;
  });
  afterAll(async () => {
    await resetCatalog(prisma);
    await app.close();
  });

  it('sert accueil, liste, fiche, catégories et marques avec cache et sans clés privées', async () => {
    const server = request(app.getHttpServer());
    for (const path of [
      '/api/home',
      '/api/categories',
      '/api/categories/leurres',
      '/api/brands',
      '/api/products',
      '/api/products/jig-akami',
    ]) {
      const response = await server.get(path).expect(200);
      expect(response.headers['cache-control']).toContain('max-age=60');
      expect(response.headers.etag).toBeTruthy();
      assertPrivateKeysAbsent(response.body);
    }
    const home = (await server.get('/api/home')).body;
    expect(home.newProducts[0]).toMatchObject({
      href: '/produit/jig-akami',
      name: 'Jig Akami',
      brand: 'Akami',
      price: '19.900',
      compareAtPrice: '24.900',
      stockStatus: 'LOW_STOCK',
    });
    expect(home.promotions).toHaveLength(1);
    const categoryTree = (await server.get('/api/categories')).body;
    expect(categoryTree.find((entry: { slug: string }) => entry.slug === 'leurres').productCount).toBe(1);
    expect(
      (
        await server.get(
          '/api/products?category=leurres&brand=akami&promo=true',
        )
      ).body,
    ).toMatchObject({ total: 1, page: 1, limit: 24 });
    const detail = await server.get('/api/products/jig-akami').expect(200);
    expect(detail.body.variants[0]).toMatchObject({
      sku: 'AKA-JIG-1',
      price: '19.900',
      stockStatus: 'LOW_STOCK',
    });
    await server.get('/api/products/brouillon').expect(404);
    const missing = await server.get('/api/products/inconnu').expect(404);
    expect(missing.headers['cache-control']).toBe('public, max-age=30');
  });

  it('répond avec 304 lorsque le ETag est inchangé', async () => {
    const first = await request(app.getHttpServer())
      .get('/api/home')
      .expect(200);
    await request(app.getHttpServer())
      .get('/api/home')
      .set('If-None-Match', first.headers.etag)
      .expect(304);
  });

  it('calcule les statuts publics sans renvoyer la quantité', async () => {
    const brand = await prisma.brand.findUniqueOrThrow({
      where: { slug: 'akami' },
    });
    const make = async (
      name: string,
      stock: number,
      availability: 'OUT_OF_STOCK' | 'INCOMING' | 'ON_ORDER',
    ) =>
      prisma.product.create({
        data: {
          name,
          slug: name.toLowerCase().replaceAll(' ', '-'),
          status: 'ACTIVE',
          brandId: brand.id,
          categories: { create: { categoryId: family } },
          variants: {
            create: {
              sku: `SKU-${name.toUpperCase().replaceAll(' ', '-')}`,
              label: '1',
              price: '10.000',
              stock,
              lowStockThreshold: 3,
              availability,
            },
          },
        },
      });
    await make('Au dessus', 4, 'OUT_OF_STOCK');
    await make('Limite', 1, 'OUT_OF_STOCK');
    await make('Rupture', 0, 'OUT_OF_STOCK');
    await make('Arrivage', 0, 'INCOMING');
    await make('Sur commande', 0, 'ON_ORDER');
    const response = await request(app.getHttpServer())
      .get('/api/products?sort=name&limit=48')
      .expect(200);
    const states = Object.fromEntries(
      response.body.items.map((item: { name: string; stockStatus: string }) => [
        item.name,
        item.stockStatus,
      ]),
    );
    expect(states).toMatchObject({
      'Au dessus': 'IN_STOCK',
      Limite: 'LOW_STOCK',
      Rupture: 'OUT_OF_STOCK',
      Arrivage: 'INCOMING',
      'Sur commande': 'ON_ORDER',
    });
    assertPrivateKeysAbsent(response.body);
  });

  it('rejette les paramètres de liste hors liste blanche', async () => {
    await request(app.getHttpServer())
      .get('/api/products?sort=stock')
      .expect(400);
    await request(app.getHttpServer())
      .get('/api/products?limit=49')
      .expect(400);
    await request(app.getHttpServer()).get('/api/products?page=0').expect(400);
    await request(app.getHttpServer())
      .get('/api/categories/slug%22invalide')
      .expect(400);
  });
});
