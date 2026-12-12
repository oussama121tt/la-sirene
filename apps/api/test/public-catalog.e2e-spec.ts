import { NestFastifyApplication } from '@nestjs/platform-fastify';
import request from 'supertest';
import pg from 'pg';
import { vi } from 'vitest';
import { Prisma } from '../src/generated/prisma/client.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { resetCatalog } from './catalog-reset.js';
import { createTestApp } from './create-test-app.js';
import { assertPublicShape } from './public-shape.js';

describe('Catalogue public (e2e)', () => {
  let app: NestFastifyApplication;
  let prisma: PrismaService;
  let family: string;
  let childFamily: string;
  let brandId: string;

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
    const child = await prisma.category.create({
      data: { name: 'Jigs', slug: 'jigs', type: 'FAMILY', parentId: family },
    });
    childFamily = child.id;
    const technique = await prisma.category.create({
      data: { name: 'Jigging', slug: 'jigging', type: 'TECHNIQUE' },
    });
    const brand = await prisma.brand.create({
      data: { name: 'Akami', slug: 'akami' },
    });
    brandId = brand.id;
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

  const makeProduct = (input: {
    name: string;
    slug: string;
    variants: {
      sku: string;
      label?: string;
      price: string | null;
      compareAtPrice?: string | null;
      stock?: number;
      lowStockThreshold?: number;
      availability?: 'OUT_OF_STOCK' | 'INCOMING' | 'ON_ORDER';
      isActive?: boolean;
      attributes?: Record<string, unknown>;
    }[];
    categoryId?: string;
    brandId?: string | null;
    status?: 'ACTIVE' | 'DRAFT' | 'ARCHIVED';
    createdAt?: Date;
    shortDescription?: string | null;
    attributes?: Record<string, unknown>;
  }) =>
    prisma.product.create({
      data: {
        name: input.name,
        slug: input.slug,
        status: input.status ?? 'ACTIVE',
        brandId: input.brandId === undefined ? brandId : input.brandId,
        ...(input.createdAt ? { createdAt: input.createdAt } : {}),
        ...(input.shortDescription !== undefined
          ? { shortDescription: input.shortDescription }
          : {}),
        attributes: (input.attributes ?? {}) as Prisma.InputJsonValue,
        categories: { create: { categoryId: input.categoryId ?? family } },
        variants: {
          create: input.variants.map((variant) => ({
            sku: variant.sku,
            label: variant.label ?? '',
            price: variant.price,
            ...(variant.compareAtPrice !== undefined
              ? { compareAtPrice: variant.compareAtPrice }
              : {}),
            stock: variant.stock ?? 5,
            lowStockThreshold: variant.lowStockThreshold ?? 3,
            availability: variant.availability ?? 'OUT_OF_STOCK',
            isActive: variant.isActive ?? true,
            attributes: (variant.attributes ?? {}) as Prisma.InputJsonValue,
          })),
        },
      },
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
      const kind =
        path === '/api/home'
          ? 'home'
          : path === '/api/categories'
            ? 'category'
            : path === '/api/categories/leurres'
              ? 'categoryDetail'
              : path === '/api/brands'
                ? 'brand'
                : path === '/api/products'
                  ? 'list'
                  : 'detail';
      assertPublicShape(response.body, kind);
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
    expect(
      categoryTree.find((entry: { slug: string }) => entry.slug === 'leurres')
        .productCount,
    ).toBe(1);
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
    assertPublicShape(response.body, 'list');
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

  it('rejette une clé sensible injectée dans une carte publique', () => {
    expect(() =>
      assertPublicShape(
        {
          href: '/produit/test',
          name: 'Test',
          brand: null,
          image: null,
          price: '1.000',
          priceMax: null,
          compareAtPrice: null,
          stockStatus: 'IN_STOCK',
          costPrice: '0.500',
        },
        'card',
      ),
    ).toThrow();
  });

  it('masque les produits archivés des fiches, de l’accueil et des listes', async () => {
    await makeProduct({
      name: 'Archivé',
      slug: 'archive-test',
      status: 'ARCHIVED',
      variants: [{ sku: 'ARCH-1', price: '1.000' }],
    });
    await request(app.getHttpServer())
      .get('/api/products/archive-test')
      .expect(404);
    const [home, list] = await Promise.all([
      request(app.getHttpServer()).get('/api/home').expect(200),
      request(app.getHttpServer()).get('/api/products').expect(200),
    ]);
    expect(
      home.body.newProducts.some(
        (item: { name: string }) => item.name === 'Archivé',
      ),
    ).toBe(false);
    expect(
      list.body.items.some((item: { name: string }) => item.name === 'Archivé'),
    ).toBe(false);
  });

  it('ignore les variantes inactives et sans prix pour la fiche, les prix et le stock', async () => {
    await makeProduct({
      name: 'Variantes filtrées',
      slug: 'variantes-filtrees',
      variants: [
        { sku: 'ACT-1', price: '20.000', stock: 4 },
        { sku: 'INACTIF-1', price: '1.000', stock: 0, isActive: false },
        { sku: 'SANS-PRIX-1', price: null, stock: 0 },
      ],
    });
    const { body } = await request(app.getHttpServer())
      .get('/api/products/variantes-filtrees')
      .expect(200);
    expect(
      body.variants.map((variant: { sku: string }) => variant.sku),
    ).toEqual(['ACT-1']);
    expect(body.price).toBe('20.000');
    expect(body.priceMax).toBe('20.000');
    expect(body.stockStatus).toBe('IN_STOCK');
  });

  it('masque les produits dont la famille est désactivée', async () => {
    await makeProduct({
      name: 'Famille cachée',
      slug: 'famille-cachee',
      variants: [{ sku: 'FAM-1', price: '2.000' }],
    });
    await prisma.category.update({
      where: { id: family },
      data: { isActive: false },
    });
    await request(app.getHttpServer())
      .get('/api/products/famille-cachee')
      .expect(404);
    const [home, list] = await Promise.all([
      request(app.getHttpServer()).get('/api/home').expect(200),
      request(app.getHttpServer()).get('/api/products').expect(200),
    ]);
    expect(
      home.body.newProducts.some(
        (item: { name: string }) => item.name === 'Famille cachée',
      ),
    ).toBe(false);
    expect(
      list.body.items.some(
        (item: { name: string }) => item.name === 'Famille cachée',
      ),
    ).toBe(false);
  });

  it('retire de la boutique les produits d’une marque désactivée', async () => {
    await makeProduct({
      name: 'Marque cachée',
      slug: 'marque-cachee',
      variants: [{ sku: 'BRAND-1', price: '2.000' }],
    });
    await prisma.brand.update({
      where: { id: brandId },
      data: { isActive: false },
    });
    await request(app.getHttpServer())
      .get('/api/products/marque-cachee')
      .expect(404);
    const [home, list] = await Promise.all([
      request(app.getHttpServer()).get('/api/home').expect(200),
      request(app.getHttpServer()).get('/api/products').expect(200),
    ]);
    expect(
      home.body.newProducts.some(
        (item: { name: string }) => item.name === 'Marque cachée',
      ),
    ).toBe(false);
    expect(
      list.body.items.some(
        (item: { name: string }) => item.name === 'Marque cachée',
      ),
    ).toBe(false);
  });

  it('trie les nouveautés, limite l’accueil à 12 et ne garde que les vraies promos', async () => {
    await prisma.product.update({
      where: { slug: 'jig-akami' },
      data: { createdAt: new Date('2019-01-01T00:00:00Z') },
    });
    const newestNames: string[] = [];
    for (let index = 0; index < 14; index++) {
      const name = `Nouveauté ${String(index).padStart(2, '0')}`;
      newestNames.push(name);
      await makeProduct({
        name,
        slug: `nouveaute-${index}`,
        createdAt: new Date(Date.UTC(2020, 0, index + 1)),
        variants: [{ sku: `NEW-${index}`, price: '10.000' }],
      });
    }
    await makeProduct({
      name: 'Promo valide',
      slug: 'promo-valide',
      createdAt: new Date('2018-01-01'),
      variants: [{ sku: 'PROMO-OK', price: '8.000', compareAtPrice: '10.000' }],
    });
    await makeProduct({
      name: 'Prix identique',
      slug: 'promo-identique',
      createdAt: new Date('2018-01-02'),
      variants: [
        { sku: 'PROMO-EQ', price: '10.000', compareAtPrice: '10.000' },
      ],
    });
    await makeProduct({
      name: 'Promo variante inactive',
      slug: 'promo-inactive',
      createdAt: new Date('2018-01-03'),
      variants: [
        {
          sku: 'PROMO-OFF',
          price: '8.000',
          compareAtPrice: '10.000',
          isActive: false,
        },
      ],
    });
    const { body } = await request(app.getHttpServer())
      .get('/api/home')
      .expect(200);
    expect(body.newProducts).toHaveLength(12);
    expect(body.newProducts.map((item: { name: string }) => item.name)).toEqual(
      newestNames.slice(2).reverse(),
    );
    expect(body.promotions.map((item: { name: string }) => item.name)).toEqual([
      'Jig Akami',
      'Promo valide',
    ]);
  });

  it('applique chaque tri de liste dans l’ordre demandé', async () => {
    await prisma.product.update({
      where: { slug: 'jig-akami' },
      data: { createdAt: new Date('2000-01-01') },
    });
    const rows = [
      { name: 'Delta', slug: 'tri-delta', price: '40.000', date: '2020-04-01' },
      { name: 'Alpha', slug: 'tri-alpha', price: '10.000', date: '2020-03-01' },
      {
        name: 'Charlie',
        slug: 'tri-charlie',
        price: '30.000',
        date: '2020-02-01',
      },
      { name: 'Bravo', slug: 'tri-bravo', price: '20.000', date: '2020-01-01' },
    ];
    for (const [index, row] of rows.entries()) {
      await makeProduct({
        ...row,
        createdAt: new Date(row.date),
        variants: [{ sku: `TRI-${index}`, price: row.price }],
      });
    }
    const names = async (sort: string) =>
      (
        await request(app.getHttpServer())
          .get(`/api/products?brand=akami&sort=${sort}&limit=48`)
          .expect(200)
      ).body.items.map((item: { name: string }) => item.name);
    expect(await names('newest')).toEqual([
      'Delta',
      'Alpha',
      'Charlie',
      'Bravo',
      'Jig Akami',
    ]);
    expect(await names('price_asc')).toEqual([
      'Alpha',
      'Jig Akami',
      'Bravo',
      'Charlie',
      'Delta',
    ]);
    expect(await names('price_desc')).toEqual([
      'Delta',
      'Charlie',
      'Bravo',
      'Jig Akami',
      'Alpha',
    ]);
    expect(await names('name')).toEqual([
      'Alpha',
      'Bravo',
      'Charlie',
      'Delta',
      'Jig Akami',
    ]);
  });

  it('pagine avec total exact, accepte 48, refuse 49 et inclut les sous-catégories', async () => {
    for (let index = 0; index < 25; index++) {
      await makeProduct({
        name: `Page ${String(index).padStart(2, '0')}`,
        slug: `page-${index}`,
        variants: [{ sku: `PAGE-${index}`, price: '5.000' }],
      });
    }
    await makeProduct({
      name: 'Produit enfant',
      slug: 'produit-enfant',
      categoryId: childFamily,
      variants: [{ sku: 'CHILD-1', price: '7.000' }],
    });
    const first = await request(app.getHttpServer())
      .get('/api/products?sort=name&page=1&limit=24')
      .expect(200);
    const second = await request(app.getHttpServer())
      .get('/api/products?sort=name&page=2&limit=24')
      .expect(200);
    expect(first.body.total).toBe(27);
    expect(second.body.total).toBe(27);
    expect(
      second.body.items.map((item: { href: string }) => item.href),
    ).not.toEqual(first.body.items.map((item: { href: string }) => item.href));
    expect(
      (
        await request(app.getHttpServer())
          .get('/api/products?limit=48')
          .expect(200)
      ).body.limit,
    ).toBe(48);
    await request(app.getHttpServer())
      .get('/api/products?limit=49')
      .expect(400);
    const parent = await request(app.getHttpServer())
      .get('/api/products?category=leurres')
      .expect(200);
    expect(
      parent.body.items.some(
        (item: { href: string }) => item.href === '/produit/produit-enfant',
      ),
    ).toBe(true);
  });

  it('filtre par disponibilité et plusieurs marques', async () => {
    const other = await prisma.brand.create({
      data: { name: 'Sele', slug: 'sele' },
    });
    await makeProduct({
      name: 'En stock',
      slug: 'en-stock',
      variants: [{ sku: 'STOCK-1', price: '10.000', stock: 8 }],
    });
    await makeProduct({
      name: 'Séle rupture',
      slug: 'sele-rupture',
      brandId: other.id,
      variants: [{ sku: 'STOCK-2', price: '11.000', stock: 0 }],
    });
    const inStock = await request(app.getHttpServer())
      .get('/api/products?inStock=true')
      .expect(200);
    expect(
      inStock.body.items.map((item: { href: string }) => item.href),
    ).toContain('/produit/en-stock');
    expect(
      inStock.body.items.map((item: { href: string }) => item.href),
    ).not.toContain('/produit/sele-rupture');
    const brands = await request(app.getHttpServer())
      .get('/api/products?brand=akami,sele&limit=48')
      .expect(200);
    expect(
      brands.body.items.map((item: { href: string }) => item.href),
    ).toEqual(
      expect.arrayContaining(['/produit/en-stock', '/produit/sele-rupture']),
    );
  });

  it('publie le plan du site : adresses publiques et dates seulement', async () => {
    const archived = await makeProduct({
      name: 'Archivé',
      slug: 'archive',
      status: 'ARCHIVED',
      variants: [{ sku: 'ARC-1', price: '5.000' }],
    });
    const hiddenBrand = await prisma.brand.create({
      data: { name: 'Cachée', slug: 'cachee', isActive: false },
    });
    await makeProduct({
      name: 'Marque cachée',
      slug: 'marque-cachee',
      brandId: hiddenBrand.id,
      variants: [{ sku: 'HID-1', price: '5.000' }],
    });
    await prisma.category.create({
      data: {
        name: 'Inactive',
        slug: 'inactive',
        type: 'FAMILY',
        isActive: false,
      },
    });
    void archived;
    const { body } = await request(app.getHttpServer())
      .get('/api/sitemap')
      .expect(200);
    expect(Object.keys(body).sort()).toEqual([
      'brands',
      'categories',
      'products',
      'universes',
    ]);
    expect(body.products.map((p: { slug: string }) => p.slug)).toEqual([
      'jig-akami',
    ]);
    expect(body.categories.map((c: { slug: string }) => c.slug)).toEqual([
      'jigging',
      'jigs',
      'leurres',
    ]);
    expect(body.brands.map((b: { slug: string }) => b.slug)).toEqual(['akami']);
    for (const entry of [
      ...body.products,
      ...body.categories,
      ...body.brands,
      ...body.universes,
    ]) {
      expect(Object.keys(entry).sort()).toEqual(['slug', 'updatedAt']);
      expect(Number.isNaN(Date.parse(entry.updatedAt))).toBe(false);
    }
  });

  it('la date d’une fiche suit la modification d’un prix', async () => {
    const before = (
      await request(app.getHttpServer()).get('/api/sitemap').expect(200)
    ).body.products[0].updatedAt;
    await new Promise((resolve) => setTimeout(resolve, 20));
    await prisma.productVariant.updateMany({
      where: { sku: 'AKA-JIG-1' },
      data: { price: '18.900' },
    });
    const after = (
      await request(app.getHttpServer()).get('/api/sitemap').expect(200)
    ).body.products[0].updatedAt;
    expect(Date.parse(after)).toBeGreaterThan(Date.parse(before));
  });

  it('construit aussi les axes de la famille parente', async () => {
    await prisma.attributeDefinition.create({
      data: {
        categoryId: childFamily,
        key: 'taille',
        label: 'Taille',
        type: 'NUMBER',
        level: 'VARIANT',
        decimals: 1,
        position: 0,
      },
    });
    await prisma.attributeDefinition.create({
      data: {
        categoryId: family,
        key: 'couleur',
        label: 'Couleur',
        type: 'TEXT',
        level: 'VARIANT',
        position: 1,
      },
    });
    await makeProduct({
      name: 'Turlutte test',
      slug: 'turlutte-test',
      categoryId: childFamily,
      variants: [
        {
          sku: 'TUR-1',
          price: '10.000',
          attributes: { taille: 2.5, couleur: 'Rose' },
        },
        {
          sku: 'TUR-2',
          price: '12.000',
          attributes: { taille: 3, couleur: 'Orange' },
        },
      ],
    });
    const { body } = await request(app.getHttpServer())
      .get('/api/products/turlutte-test')
      .expect(200);
    expect(body.axes.map((axis: { key: string }) => axis.key)).toEqual([
      'taille',
      'couleur',
    ]);
    expect(body.variants[0].attributesFormatted).toEqual([
      { label: 'Taille', value: '2,5' },
      { label: 'Couleur', value: 'Rose' },
    ]);
  });

  it('formate les caractéristiques et construit les axes à partir des variantes', async () => {
    const define = (
      key: string,
      label: string,
      type: 'NUMBER' | 'SELECT' | 'BOOLEAN' | 'TEXT',
      level: 'PRODUCT' | 'VARIANT',
      extra: object = {},
    ) =>
      prisma.attributeDefinition.create({
        data: {
          categoryId: family,
          key,
          label,
          type,
          level,
          position: definitionsOrder.indexOf(key),
          ...extra,
        },
      });
    const definitionsOrder = [
      'diametre',
      'materiau',
      'etanche',
      'longueur',
      'type',
      'couleur',
      'bool_test',
      'sans_valeur',
    ];
    await define('diametre', 'Diamètre', 'NUMBER', 'PRODUCT', {
      decimals: 1,
      unit: 'mm',
    });
    await define('materiau', 'Matériau', 'SELECT', 'PRODUCT', {
      options: [
        { id: 'metal', label: 'Métal' },
        { id: 'carbone', label: 'Carbone' },
      ],
    });
    await define('etanche', 'Étanche', 'BOOLEAN', 'PRODUCT');
    await define('longueur', 'Longueur', 'NUMBER', 'VARIANT', {
      decimals: 2,
      unit: 'm',
    });
    await define('type', 'Type', 'SELECT', 'VARIANT', {
      options: [
        { id: 'spinning', label: 'Spinning' },
        { id: 'surfcasting', label: 'Surfcasting' },
      ],
    });
    await define('couleur', 'Couleur', 'TEXT', 'VARIANT');
    await define('bool_test', 'Test booléen', 'BOOLEAN', 'VARIANT');
    await define('sans_valeur', 'Sans valeur', 'NUMBER', 'VARIANT', {
      decimals: 0,
    });
    await makeProduct({
      name: 'Produit axes',
      slug: 'produit-axes',
      shortDescription: 'A'.repeat(200),
      attributes: { diametre: 1.2, materiau: 'carbone', etanche: false },
      variants: [
        {
          sku: 'AXE-1',
          price: '20.000',
          attributes: {
            longueur: 4.2,
            type: 'surfcasting',
            couleur: 'Bleu',
            bool_test: true,
          },
        },
        {
          sku: 'AXE-2',
          price: '10.000',
          attributes: {
            longueur: 3.6,
            type: 'spinning',
            couleur: 'Vert',
            bool_test: false,
          },
        },
      ],
    });
    const { body } = await request(app.getHttpServer())
      .get('/api/products/produit-axes')
      .expect(200);
    expect(body.attributes).toEqual([
      { label: 'Diamètre', value: '1,2 mm' },
      { label: 'Matériau', value: 'Carbone' },
      { label: 'Étanche', value: 'Non' },
    ]);
    expect(body.axes).toEqual([
      {
        key: 'longueur',
        label: 'Longueur',
        options: [
          { value: 3.6, label: '3,60 m' },
          { value: 4.2, label: '4,20 m' },
        ],
      },
      {
        key: 'type',
        label: 'Type',
        options: [
          { value: 'spinning', label: 'Spinning' },
          { value: 'surfcasting', label: 'Surfcasting' },
        ],
      },
      {
        key: 'couleur',
        label: 'Couleur',
        options: [
          { value: 'Bleu', label: 'Bleu' },
          { value: 'Vert', label: 'Vert' },
        ],
      },
      {
        key: 'bool_test',
        label: 'Test booléen',
        options: [
          { value: true, label: 'Oui' },
          { value: false, label: 'Non' },
        ],
      },
    ]);
    expect(body.price).toBe('10.000');
    expect(body.priceMax).toBe('20.000');
    expect(body.seo.description).toHaveLength(160);
  });

  it('exécute le même nombre de requêtes SQL pour 1, 24 et 48 produits', async () => {
    for (let index = 0; index < 48; index++) {
      await makeProduct({
        name: `SQL ${String(index).padStart(2, '0')}`,
        slug: `sql-${index}`,
        variants: [{ sku: `SQL-${index}`, price: '5.000' }],
      });
    }
    const queryCount = async (limit: number) => {
      const spy = vi.spyOn(pg.Client.prototype, 'query');
      try {
        const response = await request(app.getHttpServer())
          .get(`/api/products?limit=${limit}`)
          .expect(200);
        expect(response.body.items).toHaveLength(limit);
        return spy.mock.calls.length;
      } finally {
        spy.mockRestore();
      }
    };
    const counts = [
      await queryCount(1),
      await queryCount(24),
      await queryCount(48),
    ];
    expect(counts).toEqual([9, 9, 9]);
  });
});
