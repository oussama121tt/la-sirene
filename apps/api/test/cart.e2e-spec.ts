import { NestFastifyApplication } from '@nestjs/platform-fastify';
import request from 'supertest';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { resetCatalog } from './catalog-reset.js';
import { createTestApp } from './create-test-app.js';

const SHOP = 'http://localhost:3000';

describe('Panier (e2e)', () => {
  let app: NestFastifyApplication;
  let prisma: PrismaService;
  let agent: ReturnType<typeof request.agent>;
  let csrfToken: string;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    agent = request.agent(app.getHttpServer());
    const csrf = await agent.get('/api/csrf').set('Origin', SHOP);
    csrfToken = csrf.body.csrfToken;
  });

  beforeEach(async () => {
    await resetCatalog(prisma);
  });

  async function price(items: { variantId: string; quantity: number }[]) {
    return agent
      .post('/api/cart/price')
      .set('Origin', SHOP)
      .set('X-CSRF-Token', csrfToken)
      .send({ items })
      .expect(200);
  }

  it('recalcule le prix et le total à partir du stock réel, pas de ce qu’envoie le client', async () => {
    const product = await prisma.product.create({
      data: {
        name: 'Canne Akami',
        slug: 'canne-akami',
        status: 'ACTIVE',
        variants: {
          create: {
            sku: 'AKA-CANNE-1',
            label: '2,40 m',
            price: '49.900',
            stock: 5,
          },
        },
      },
      include: { variants: true },
    });
    const variantId = product.variants[0].id;

    const response = await price([{ variantId, quantity: 2 }]);

    expect(response.body.items).toEqual([
      expect.objectContaining({
        id: variantId,
        unitPrice: '49.900',
        quantity: 2,
        maxQuantity: 5,
        stockStatus: 'IN_STOCK',
      }),
    ]);
    expect(response.body.totals).toEqual({
      subtotal: '99.800',
      discount: null,
      couponCode: null,
      deliveryFee: null,
      total: '99.800',
    });
    expect(response.body.unknownIds).toEqual([]);
    expect(response.body.changed).toBe(false);
  });

  it('réduit la quantité au stock disponible, sans jamais dépasser', async () => {
    const product = await prisma.product.create({
      data: {
        name: 'Moulinet Akami',
        slug: 'moulinet-akami',
        status: 'ACTIVE',
        variants: {
          create: { sku: 'AKA-MOUL-1', label: '3000', price: '89.000', stock: 2 },
        },
      },
      include: { variants: true },
    });
    const variantId = product.variants[0].id;

    const response = await price([{ variantId, quantity: 10 }]);

    expect(response.body.changed).toBe(true);
    expect(response.body.items[0]).toEqual(
      expect.objectContaining({ quantity: 2, maxQuantity: 2 }),
    );
    expect(response.body.totals.subtotal).toBe('178.000');
  });

  it('met en rupture un article épuisé ou retiré de la vente, et écarte un identifiant introuvable', async () => {
    const outOfStock = await prisma.product.create({
      data: {
        name: 'Hameçons épuisés',
        slug: 'hamecons-epuises',
        status: 'ACTIVE',
        variants: { create: { sku: 'OUT-1', label: 'Taille 2', price: '9.900', stock: 0 } },
      },
      include: { variants: true },
    });
    const archived = await prisma.product.create({
      data: {
        name: 'Leurre retiré',
        slug: 'leurre-retire',
        status: 'ARCHIVED',
        variants: { create: { sku: 'ARC-1', label: 'Unique', price: '14.900', stock: 9 } },
      },
      include: { variants: true },
    });

    const response = await price([
      { variantId: outOfStock.variants[0].id, quantity: 1 },
      { variantId: archived.variants[0].id, quantity: 1 },
      { variantId: 'inconnu0000000000000000000', quantity: 1 },
    ]);

    expect(response.body.changed).toBe(true);
    expect(response.body.totals.subtotal).toBe('0.000');
    expect(response.body.items).toHaveLength(2);
    expect(
      response.body.items.every(
        (item: { quantity: number; maxQuantity: number; stockStatus: string }) =>
          item.quantity === 0 &&
          item.maxQuantity === 0 &&
          item.stockStatus === 'OUT_OF_STOCK',
      ),
    ).toBe(true);
    expect(response.body.unknownIds).toEqual(['inconnu0000000000000000000']);
  });

  it('ajoute les vrais frais de livraison du gouvernorat quand il est fourni', async () => {
    const product = await prisma.product.create({
      data: {
        name: 'Canne Akami',
        slug: 'canne-akami-livraison',
        status: 'ACTIVE',
        variants: {
          create: { sku: 'AKA-CANNE-2', label: '2,40 m', price: '50.000', stock: 5 },
        },
      },
      include: { variants: true },
    });
    const variantId = product.variants[0].id;
    await prisma.shopSettings.upsert({
      where: { id: 'shop' },
      create: {
        id: 'shop',
        defaultFee: '7.000',
        freeAbove: null,
        feePerGovernorate: { Tunis: '4.000' },
      },
      update: { defaultFee: '7.000', freeAbove: null, feePerGovernorate: { Tunis: '4.000' } },
    });

    const withoutGovernorate = await price([{ variantId, quantity: 1 }]);
    expect(withoutGovernorate.body.totals).toEqual(
      expect.objectContaining({ deliveryFee: null, total: '50.000' }),
    );

    const defaultFee = await agent
      .post('/api/cart/price')
      .set('Origin', SHOP)
      .set('X-CSRF-Token', csrfToken)
      .send({ items: [{ variantId, quantity: 1 }], governorate: 'Sfax' })
      .expect(200);
    expect(defaultFee.body.totals).toEqual(
      expect.objectContaining({ deliveryFee: '7.000', total: '57.000' }),
    );

    const governorateFee = await agent
      .post('/api/cart/price')
      .set('Origin', SHOP)
      .set('X-CSRF-Token', csrfToken)
      .send({ items: [{ variantId, quantity: 1 }], governorate: 'Tunis' })
      .expect(200);
    expect(governorateFee.body.totals).toEqual(
      expect.objectContaining({ deliveryFee: '4.000', total: '54.000' }),
    );

    // Ne pas laisser ce réglage pour les tests suivants (commande, etc.).
    await prisma.shopSettings.deleteMany();
  });

  it('refuse un panier vide ou une quantité hors limites', async () => {
    const invalid = (items: unknown) =>
      agent
        .post('/api/cart/price')
        .set('Origin', SHOP)
        .set('X-CSRF-Token', csrfToken)
        .send({ items })
        .expect(400);
    await invalid([]);
    await invalid([{ variantId: 'x', quantity: 0 }]);
    await invalid([{ variantId: 'x', quantity: 100 }]);
  });

  it('refuse un POST sans l’origine et le jeton CSRF attendus', async () => {
    await request(app.getHttpServer())
      .post('/api/cart/price')
      .send({ items: [{ variantId: 'x', quantity: 1 }] })
      .expect(403);
  });
});
