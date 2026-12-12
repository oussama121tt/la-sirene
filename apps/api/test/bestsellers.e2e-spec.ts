// Meilleures ventes : calcul de nuit (90 jours, commandes confirmées et
// au-delà) et affichage sur l'accueil (visibilité réappliquée à la lecture).
import { NestFastifyApplication } from '@nestjs/platform-fastify';
import request from 'supertest';
import {
  BESTSELLER_MIN_PRODUCTS,
  BestsellersService,
  tally,
} from '../src/bestsellers/bestsellers.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { resetCatalog } from './catalog-reset.js';
import { createTestApp } from './create-test-app.js';
import { assertPublicShape } from './public-shape.js';

describe('tally', () => {
  it('additionne par produit, ignore les inconnus et trie', () => {
    const ids = new Map([
      ['a', '1'],
      ['b', '2'],
      ['c', '3'],
    ]);
    expect(
      tally(
        [
          { productSlug: 'a', quantity: 2 },
          { productSlug: 'b', quantity: 5 },
          { productSlug: 'a', quantity: 4 },
          { productSlug: 'supprime', quantity: 9 },
          { productSlug: 'c', quantity: 0 },
        ],
        ids,
      ),
    ).toEqual(
      [
        { productId: '2', units: 5 },
        { productId: '1', units: 6 },
      ].sort((x, y) => y.units - x.units),
    );
  });
});

describe('Meilleures ventes (e2e)', () => {
  let app: NestFastifyApplication;
  let prisma: PrismaService;
  let service: BestsellersService;
  let seq = 0;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    service = new BestsellersService(prisma);
  });
  beforeEach(async () => {
    await resetCatalog(prisma);
    await prisma.productBestseller.deleteMany();
  });
  afterAll(async () => {
    await resetCatalog(prisma);
    await app.close();
  });

  async function product(slug: string, status: 'ACTIVE' | 'DRAFT' = 'ACTIVE') {
    const family = await prisma.category.upsert({
      where: { slug: 'cannes' },
      update: {},
      create: { name: 'Cannes', slug: 'cannes', type: 'FAMILY' },
    });
    return prisma.product.create({
      data: {
        name: slug,
        slug,
        status,
        categories: { create: { categoryId: family.id } },
        variants: {
          create: {
            sku: `S-${slug}`,
            label: slug,
            price: '10.000',
            stock: 9,
            isActive: true,
          },
        },
      },
    });
  }

  async function sell(
    slug: string,
    quantity: number,
    status:
      | 'PENDING'
      | 'CONFIRMED'
      | 'PREPARING'
      | 'SHIPPED'
      | 'DELIVERED'
      | 'CANCELLED'
      | 'RETURNED' = 'CONFIRMED',
    daysAgo = 1,
  ) {
    seq += 1;
    const order = await prisma.order.create({
      data: {
        clientRequestId: `req-${seq}`,
        payloadHash: `hash-${seq}`,
        status,
        fullName: 'Client',
        phone: '22345678',
        governorate: 'Sfax',
        city: 'Sfax',
        address: 'Rue 1',
        subtotal: '10.000',
        deliveryFee: '0.000',
        total: '10.000',
        createdAt: new Date(Date.now() - daysAgo * 86_400_000),
      },
    });
    await prisma.orderItem.create({
      data: {
        orderId: order.id,
        productSlug: slug,
        productName: slug,
        sku: `S-${slug}`,
        variantLabel: slug,
        unitPrice: '10.000',
        quantity,
      },
    });
  }

  const home = async () =>
    (await request(app.getHttpServer()).get('/api/home').expect(200)).body;

  it('calcule les unités sur 90 jours, statuts honorés seulement', async () => {
    for (const slug of ['a', 'b', 'c', 'd', 'e']) await product(slug);
    await sell('a', 3, 'CONFIRMED');
    await sell('a', 2, 'DELIVERED');
    await sell('b', 4, 'SHIPPED');
    await sell('c', 7, 'CANCELLED');
    await sell('c', 1, 'PENDING');
    await sell('d', 5, 'RETURNED');
    await sell('e', 6, 'PREPARING', 91);
    await sell('e', 1, 'CONFIRMED', 89);

    expect(await service.recompute()).toBe(3);
    const rows = await prisma.productBestseller.findMany({
      include: { product: { select: { slug: true } } },
      orderBy: { units: 'desc' },
    });
    expect(rows.map((r) => [r.product.slug, r.units])).toEqual([
      ['a', 5],
      ['b', 4],
      ['e', 1],
    ]);
  });

  it('est recalculé en entier : une annulation retire la vente', async () => {
    await product('a');
    await sell('a', 3);
    await service.recompute();
    expect(await prisma.productBestseller.count()).toBe(1);
    await prisma.order.updateMany({ data: { status: 'CANCELLED' } });
    await service.recompute();
    expect(await prisma.productBestseller.count()).toBe(0);
  });

  it('masquée tant qu’il n’y a pas assez de produits vendus', async () => {
    for (let i = 0; i < BESTSELLER_MIN_PRODUCTS - 1; i += 1) {
      await product(`p${i}`);
      await sell(`p${i}`, 2);
    }
    await service.recompute();
    expect((await home()).bestsellers).toEqual([]);

    await product('p-last');
    await sell('p-last', 1);
    await service.recompute();
    const body = await home();
    expect(body.bestsellers.map((c: { name: string }) => c.name)).toEqual(
      ['p0', 'p1', 'p2', 'p-last'].sort((a, b) =>
        a === 'p-last' ? 1 : b === 'p-last' ? -1 : 0,
      ),
    );
    assertPublicShape(body, 'home');
  });

  it('un produit dépublié depuis le calcul ne s’affiche pas', async () => {
    for (let i = 0; i < BESTSELLER_MIN_PRODUCTS; i += 1) {
      await product(`q${i}`);
      await sell(`q${i}`, 10 - i);
    }
    await service.recompute();
    expect((await home()).bestsellers).toHaveLength(BESTSELLER_MIN_PRODUCTS);
    await prisma.product.update({
      where: { slug: 'q0' },
      data: { status: 'DRAFT' },
    });
    // Il n'en reste plus assez : la section disparaît, sans nouveau calcul.
    expect((await home()).bestsellers).toEqual([]);
  });

  it('la réponse ne contient ni quantités vendues ni commandes', async () => {
    for (let i = 0; i < BESTSELLER_MIN_PRODUCTS; i += 1) {
      await product(`r${i}`);
      await sell(`r${i}`, 3);
    }
    await service.recompute();
    const body = await home();
    expect(JSON.stringify(body.bestsellers)).not.toMatch(
      /units|quantity|order/i,
    );
  });
});
