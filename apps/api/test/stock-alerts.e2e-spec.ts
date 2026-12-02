// Réconciliation des alertes de stock : une alerte pour chaque variante sous
// son seuil, jamais de doublon, et un compteur de cloche juste.
import { NestFastifyApplication } from '@nestjs/platform-fastify';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { StockAlertsService } from '../src/stock/stock-alerts.service.js';
import { StockService } from '../src/stock/stock.service.js';
import { adminClient } from './catalog-helpers.js';
import { resetCatalog } from './catalog-reset.js';
import { createTestApp } from './create-test-app.js';

describe('Alertes de stock : réconciliation', () => {
  let app: NestFastifyApplication;
  let prisma: PrismaService;
  let admin: Awaited<ReturnType<typeof adminClient>>;
  let familyId: string;
  let n = 0;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    await app.listen(0);
    admin = await adminClient(app);
  });

  beforeEach(async () => {
    await resetCatalog(prisma);
    await prisma.adminNotification.deleteMany();
    familyId = (
      await prisma.category.create({
        data: { name: 'Cannes', slug: 'cannes', type: 'FAMILY' },
      })
    ).id;
  });

  afterAll(async () => {
    await resetCatalog(prisma);
    await app.close();
  });

  async function make(
    stock: number,
    extra: {
      status?: 'DRAFT' | 'ACTIVE' | 'ARCHIVED';
      isActive?: boolean;
      threshold?: number;
    } = {},
  ) {
    n += 1;
    const product = await prisma.product.create({
      data: {
        name: `Produit ${n}`,
        slug: `produit-${n}`,
        status: extra.status ?? 'ACTIVE',
        categories: { create: { categoryId: familyId } },
        variants: {
          create: {
            sku: `REC-${n}`,
            label: '',
            price: '10.000',
            stock,
            lowStockThreshold: extra.threshold ?? 3,
            isActive: extra.isActive ?? true,
          },
        },
      },
      include: { variants: true },
    });
    return { productId: product.id, variantId: product.variants[0].id };
  }

  const reconcile = () => StockService.reconcileAlerts(prisma);
  const unread = async () =>
    (await admin.get('/api/admin/notifications/unread-count').expect(200)).body
      .count as number;
  const types = async () =>
    (await prisma.adminNotification.findMany({ orderBy: { message: 'asc' } }))
      .map((row) => row.type)
      .sort();

  it('trois variantes sous le seuil donnent trois notifications et un compteur à 3', async () => {
    await make(0);
    await make(2);
    await make(3);
    await make(4);
    expect(await unread()).toBe(0);

    expect(await reconcile()).toEqual({ created: 3, rearmed: 0 });

    expect(await unread()).toBe(3);
    expect(await types()).toEqual(['LOW_STOCK', 'LOW_STOCK', 'OUT_OF_STOCK']);
    const rupture = await prisma.adminNotification.findFirstOrThrow({
      where: { type: 'OUT_OF_STOCK' },
    });
    expect(rupture.message).toMatch(/^Rupture : Produit \d+ \(REC-\d+\)\.$/);
  });

  it('relancée deux fois, ne crée aucun doublon', async () => {
    await make(0);
    await make(1);
    await reconcile();
    expect(await reconcile()).toEqual({ created: 0, rearmed: 0 });
    expect(await prisma.adminNotification.count()).toBe(2);
  });

  it('deux exécutions simultanées ne créent aucun doublon', async () => {
    for (const stock of [0, 1, 2, 3]) {
      await make(stock);
    }
    const results = await Promise.all(Array.from({ length: 6 }, reconcile));
    expect(results.reduce((sum, run) => sum + run.created, 0)).toBe(4);
    expect(await prisma.adminNotification.count()).toBe(4);
    const alerts = app.get(StockAlertsService);
    await Promise.all([alerts.reconcile(), alerts.reconcile()]);
    expect(await prisma.adminNotification.count()).toBe(4);
  });

  it('réarme une variante repassée au-dessus du seuil', async () => {
    const { variantId } = await make(1);
    await reconcile();
    const set = (stock: number) =>
      prisma.productVariant.update({
        where: { id: variantId },
        data: { stock },
      });
    await set(1);
    expect(await reconcile()).toEqual({ created: 0, rearmed: 0 });
    await set(9);
    expect(await reconcile()).toEqual({ created: 0, rearmed: 1 });
    await set(0);
    expect(await reconcile()).toEqual({ created: 1, rearmed: 0 });
    expect(await types()).toEqual(['LOW_STOCK', 'OUT_OF_STOCK']);
  });

  it('inclut le brouillon, exclut l’archivé et la variante inactive', async () => {
    await make(1, { status: 'DRAFT' });
    await make(1, { status: 'ACTIVE' });
    await make(1, { status: 'ARCHIVED' });
    await make(1, { isActive: false });
    expect(await reconcile()).toEqual({ created: 2, rearmed: 0 });
  });

  it('respecte le seuil propre à chaque variante', async () => {
    await make(5, { threshold: 5 });
    await make(5, { threshold: 4 });
    expect(await reconcile()).toEqual({ created: 1, rearmed: 0 });
  });

  it('marquer une notification comme lue fait baisser le compteur de 1', async () => {
    await make(1);
    await make(0);
    await reconcile();
    expect(await unread()).toBe(2);
    const [first] = await prisma.adminNotification.findMany();
    await admin
      .send('patch', `/api/admin/notifications/${first.id}/read`)
      .expect(204);
    expect(await unread()).toBe(1);
    await reconcile();
    expect(await unread()).toBe(1);
    await admin.send('patch', '/api/admin/notifications/read-all').expect(204);
    expect(await unread()).toBe(0);
  });

  it('tourne après une écriture de produit, avant la réponse', async () => {
    const { productId } = await make(5);
    const variant = await prisma.productVariant.findFirstOrThrow({
      where: { productId },
    });
    // Hors de l'application : stock mis sous le seuil sans mouvement.
    await prisma.productVariant.update({
      where: { id: variant.id },
      data: { stock: 1 },
    });
    expect(await unread()).toBe(0);
    const product = await prisma.product.findUniqueOrThrow({
      where: { id: productId },
    });
    await admin
      .send('patch', `/api/admin/products/${productId}`)
      .send({ updatedAt: product.updatedAt, name: 'Renommé' })
      .expect(200);
    expect(await unread()).toBe(1);
  });
});
