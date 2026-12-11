// Étape 4.9 : agrégat quotidien (DailySalesService) et rapport
// /api/admin/stats (AdminStatsService), y compris les droits par rôle.
import { randomUUID } from 'node:crypto';
import { NestFastifyApplication } from '@nestjs/platform-fastify';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { DailySalesService } from '../src/stats/daily-sales.service.js';
import { createClient, createUser } from './admin-helpers.js';
import { resetCatalog } from './catalog-reset.js';
import { createTestApp } from './create-test-app.js';

const ADMIN_ORIGIN = 'http://localhost:3002';

describe('Tableau de bord : agrégat quotidien et rapport (e2e)', () => {
  let app: NestFastifyApplication;
  let prisma: PrismaService;
  let dailySales: DailySalesService;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    dailySales = app.get(DailySalesService);
  });

  beforeEach(async () => {
    await resetCatalog(prisma);
    await prisma.dailySales.deleteMany();
  });

  afterAll(async () => {
    await resetCatalog(prisma);
    await prisma.dailySales.deleteMany();
    await app.close();
  });

  async function variant(price = '49.900', costPrice: string | null = '30.000') {
    const product = await prisma.product.create({
      data: {
        name: 'Canne Akami',
        slug: `canne-akami-${randomUUID()}`,
        status: 'ACTIVE',
        variants: {
          create: {
            sku: `AKA-${randomUUID()}`,
            label: '2,40 m',
            price,
            costPrice,
            stock: 10,
          },
        },
      },
      include: { variants: true },
    });
    return product.variants[0];
  }

  async function order(opts: {
    createdAt: Date;
    status: 'PENDING' | 'CONFIRMED' | 'CANCELLED' | 'RETURNED' | 'DELIVERED';
    variantId: string;
    unitPrice: string;
    quantity: number;
    governorate?: string;
    couponCode?: string;
  }) {
    return prisma.order.create({
      data: {
        clientRequestId: randomUUID(),
        payloadHash: randomUUID(),
        status: opts.status,
        fullName: 'Amine Ben Salah',
        phone: '22345678',
        governorate: opts.governorate ?? 'Tunis',
        city: 'Tunis',
        address: '12 rue de la Liberté',
        subtotal: (Number(opts.unitPrice) * opts.quantity).toFixed(3),
        deliveryFee: '7.000',
        total: (Number(opts.unitPrice) * opts.quantity + 7).toFixed(3),
        couponCode: opts.couponCode,
        createdAt: opts.createdAt,
        items: {
          create: {
            productSlug: 'canne-akami',
            productName: 'Canne Akami',
            brand: 'Akami',
            variantId: opts.variantId,
            sku: 'AKA-TEST',
            unitPrice: opts.unitPrice,
            quantity: opts.quantity,
          },
        },
      },
    });
  }

  it('recalcule la somme exacte, exclut PENDING, retire annulées et retournées', async () => {
    const v = await variant();
    const day = '2026-12-05';
    const noon = new Date(`${day}T12:00:00+01:00`);

    await order({ createdAt: noon, status: 'CONFIRMED', variantId: v.id, unitPrice: '49.900', quantity: 2 });
    await order({ createdAt: noon, status: 'DELIVERED', variantId: v.id, unitPrice: '49.900', quantity: 1 });
    await order({ createdAt: noon, status: 'PENDING', variantId: v.id, unitPrice: '49.900', quantity: 5 });
    await order({ createdAt: noon, status: 'CANCELLED', variantId: v.id, unitPrice: '49.900', quantity: 3 });
    await order({ createdAt: noon, status: 'RETURNED', variantId: v.id, unitPrice: '49.900', quantity: 4 });

    await dailySales.recomputeDay(day);

    const row = await prisma.dailySales.findUniqueOrThrow({ where: { day } });
    expect(row.orderCount).toBe(2);
    expect(row.cancelledCount).toBe(1);
    expect(row.returnedCount).toBe(1);
    expect(row.itemsSold).toBe(3);
    expect(row.revenue.toFixed(3)).toBe('149.700');
  });

  it('respecte la frontière du jour civil à Tunis, pas le jour UTC', async () => {
    const v = await variant();
    // 23h30 à Tunis le 5 décembre = 22h30 UTC le 5 décembre (UTC+1 fixe) :
    // toujours le 5 décembre à Tunis, mais proche de minuit.
    const lateInDay = new Date('2026-12-05T23:30:00+01:00');
    await order({ createdAt: lateInDay, status: 'CONFIRMED', variantId: v.id, unitPrice: '49.900', quantity: 1 });

    // 00h30 à Tunis le 6 décembre : appartient au jour suivant, pas au 5.
    const justAfterMidnight = new Date('2026-12-06T00:30:00+01:00');
    await order({ createdAt: justAfterMidnight, status: 'CONFIRMED', variantId: v.id, unitPrice: '49.900', quantity: 1 });

    await dailySales.recomputeDay('2026-12-05');
    await dailySales.recomputeDay('2026-12-06');

    const day5 = await prisma.dailySales.findUniqueOrThrow({ where: { day: '2026-12-05' } });
    const day6 = await prisma.dailySales.findUniqueOrThrow({ where: { day: '2026-12-06' } });
    expect(day5.orderCount).toBe(1);
    expect(day6.orderCount).toBe(1);
  });

  it('est idempotent : un recalcul répété donne le même résultat', async () => {
    const v = await variant();
    const day = '2026-12-05';
    await order({ createdAt: new Date(`${day}T10:00:00+01:00`), status: 'CONFIRMED', variantId: v.id, unitPrice: '49.900', quantity: 2 });

    await dailySales.recomputeDay(day);
    const first = await prisma.dailySales.findUniqueOrThrow({ where: { day } });
    await dailySales.recomputeDay(day);
    const second = await prisma.dailySales.findUniqueOrThrow({ where: { day } });

    expect(second.revenue.toFixed(3)).toBe(first.revenue.toFixed(3));
    expect(second.orderCount).toBe(first.orderCount);
  });

  describe('GET /api/admin/stats : droits par rôle', () => {
    async function statsFor(role: 'ADMIN' | 'EMPLOYE') {
      const user = await createUser(prisma, role);
      const client = await createClient(app);
      await client.login(user.email).expect(200);
      return client.agent
        .get('/api/admin/stats?from=2026-12-01&to=2026-12-31')
        .set('Origin', ADMIN_ORIGIN)
        .set('X-CSRF-Token', client.csrfToken);
    }

    it('ADMIN voit la marge et la valeur du stock', async () => {
      const res = await statsFor('ADMIN');
      expect(res.status).toBe(200);
      expect(res.body.margin).toBeDefined();
      expect(res.body.stockValue).toBeDefined();
    });

    it('EMPLOYE ne voit jamais la marge ni la valeur du stock', async () => {
      const res = await statsFor('EMPLOYE');
      expect(res.status).toBe(200);
      expect(res.body.margin).toBeUndefined();
      expect(res.body.stockValue).toBeUndefined();
      // Nulle part dans la réponse : ni marge, ni valeur du stock, ni prix
      // d'achat (le variant de test a un prix d'achat de 30,000).
      expect(JSON.stringify(res.body)).not.toMatch(
        /margin|stockValue|costPrice|purchase|achat/i,
      );
      // Le reste (commandes, chiffre d'affaires) reste visible.
      expect(res.body.totals).toBeDefined();
    });
  });

  it('refuse une période de plus de 366 jours', async () => {
    const user = await createUser(prisma, 'ADMIN');
    const client = await createClient(app);
    await client.login(user.email).expect(200);
    await client.agent
      .get('/api/admin/stats?from=2025-01-01&to=2026-12-31')
      .set('Origin', ADMIN_ORIGIN)
      .set('X-CSRF-Token', client.csrfToken)
      .expect(400);
  });
});
