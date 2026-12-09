import { randomUUID } from 'node:crypto';
import { NestFastifyApplication } from '@nestjs/platform-fastify';
import request from 'supertest';
import { Prisma } from '../src/generated/prisma/client.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { resetCatalog } from './catalog-reset.js';
import { createTestApp } from './create-test-app.js';

const SHOP = 'http://localhost:3000';

describe('Commande (e2e)', () => {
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

  const delivery = {
    fullName: 'Amine Ben Salah',
    phone: '22345678',
    governorate: 'Tunis',
    city: 'Tunis',
    address: '12 rue de la Liberté',
  };

  async function variant(stock = 5, price = '49.900') {
    const product = await prisma.product.create({
      data: {
        name: 'Canne Akami',
        slug: `canne-akami-${randomUUID()}`,
        status: 'ACTIVE',
        variants: {
          create: { sku: `AKA-${randomUUID()}`, label: '2,40 m', price, stock },
        },
      },
      include: { variants: true },
    });
    return product.variants[0].id;
  }

  function create(body: Record<string, unknown>) {
    return agent
      .post('/api/orders')
      .set('Origin', SHOP)
      .set('X-CSRF-Token', csrfToken)
      .send(body)
      .expect((res) => res);
  }

  it('crée la commande, décrémente le stock, et chiffre le total côté serveur', async () => {
    const variantId = await variant(5, '49.900');

    const response = await create({
      clientRequestId: randomUUID(),
      items: [{ variantId, quantity: 2 }],
      delivery,
    });

    expect(response.status).toBe(201);
    expect(response.body).toEqual({
      orderNumber: expect.stringMatching(/^LS-\d{4}-\d{6}$/),
      total: '99.800',
      status: 'PENDING',
    });

    const stock = await prisma.productVariant.findUniqueOrThrow({
      where: { id: variantId },
      select: { stock: true },
    });
    expect(stock.stock).toBe(3);

    const order = await prisma.order.findFirstOrThrow({
      include: { items: true, events: true },
    });
    expect(order.phone).toBe('22345678');
    expect(order.items).toHaveLength(1);
    expect(order.events).toHaveLength(1);
    expect(order.events[0].status).toBe('PENDING');
  });

  it('accepte un numéro avec indicatif ou espaces, normalisé avant stockage', async () => {
    const variantId = await variant();
    await create({
      clientRequestId: randomUUID(),
      items: [{ variantId, quantity: 1 }],
      delivery: { ...delivery, phone: '+216 22 345 678' },
    }).then((res) => expect(res.status).toBe(201));
    const order = await prisma.order.findFirstOrThrow();
    expect(order.phone).toBe('22345678');
  });

  it('refuse si le panier a changé (stock insuffisant)', async () => {
    const variantId = await variant(1);
    const response = await create({
      clientRequestId: randomUUID(),
      items: [{ variantId, quantity: 5 }],
      delivery,
    });
    expect(response.status).toBe(409);
    const stock = await prisma.productVariant.findUniqueOrThrow({
      where: { id: variantId },
      select: { stock: true },
    });
    expect(stock.stock).toBe(1);
  });

  it('rejoue la même commande pour une même clientRequestId, sans décrémenter deux fois', async () => {
    const variantId = await variant(5);
    const clientRequestId = randomUUID();
    const body = { clientRequestId, items: [{ variantId, quantity: 2 }], delivery };

    const first = await create(body);
    const second = await create(body);

    expect(first.status).toBe(201);
    expect(second.status).toBe(201);
    expect(second.body).toEqual(first.body);

    const count = await prisma.order.count();
    expect(count).toBe(1);
    const stock = await prisma.productVariant.findUniqueOrThrow({
      where: { id: variantId },
      select: { stock: true },
    });
    expect(stock.stock).toBe(3);
  });

  it('ne renvoie pas une seconde fois l’e-mail de confirmation en cas de rejeu', async () => {
    const variantId = await variant(5);
    const clientRequestId = randomUUID();
    const body = {
      clientRequestId,
      items: [{ variantId, quantity: 1 }],
      delivery,
      email: 'client@exemple.com',
    };
    // Compte avant, pas après : rien ne vide emailLog entre les tests.
    const before = await prisma.emailLog.count({ where: { template: 'commande-recue' } });

    const first = await create(body);
    const second = await create(body);

    expect(first.status).toBe(201);
    expect(second.status).toBe(201);
    expect(await prisma.order.count()).toBe(1);
    const after = await prisma.emailLog.count({ where: { template: 'commande-recue' } });
    expect(after - before).toBe(1);
  });

  it('deux envois simultanés avec la même clé ne créent qu’une commande', async () => {
    const variantId = await variant(5);
    const clientRequestId = randomUUID();
    const body = { clientRequestId, items: [{ variantId, quantity: 2 }], delivery };

    const [a, b] = await Promise.all([create(body), create(body)]);

    expect([a.status, b.status]).toEqual([201, 201]);
    expect(a.body).toEqual(b.body);
    expect(await prisma.order.count()).toBe(1);
    const stock = await prisma.productVariant.findUniqueOrThrow({
      where: { id: variantId },
      select: { stock: true },
    });
    expect(stock.stock).toBe(3);
  });

  it('deux commandes simultanées pour la dernière unité : une seule réussit', async () => {
    const variantId = await variant(1);
    const bodyFor = () => ({
      clientRequestId: randomUUID(),
      items: [{ variantId, quantity: 1 }],
      delivery,
    });

    const [a, b] = await Promise.all([create(bodyFor()), create(bodyFor())]);
    const statuses = [a.status, b.status].sort();
    expect(statuses).toEqual([201, 409]);
    expect(await prisma.order.count()).toBe(1);
  });

  it('refuse une ligne de panier répétée pour le même article', async () => {
    const variantId = await variant();
    const response = await create({
      clientRequestId: randomUUID(),
      items: [
        { variantId, quantity: 1 },
        { variantId, quantity: 2 },
      ],
      delivery,
    });
    expect(response.status).toBe(400);
  });

  it('refuse une commande sans adresse de livraison', async () => {
    const variantId = await variant();
    const response = await create({
      clientRequestId: randomUUID(),
      items: [{ variantId, quantity: 1 }],
    });
    expect(response.status).toBe(400);
  });

  it('refuse un identifiant d’envoi qui n’est pas un UUID', async () => {
    const variantId = await variant();
    const response = await create({
      clientRequestId: 'pas-un-uuid',
      items: [{ variantId, quantity: 1 }],
      delivery,
    });
    expect(response.status).toBe(400);
  });

  it('applique un code promo valide, et refuse un code inconnu', async () => {
    const variantId = await variant(5, '100.000');
    await prisma.coupon.create({
      data: { code: 'BIENVENUE10', type: 'PERCENT', value: '10' },
    });

    const ok = await create({
      clientRequestId: randomUUID(),
      items: [{ variantId, quantity: 1 }],
      delivery,
      couponCode: 'bienvenue10',
    });
    expect(ok.status).toBe(201);
    expect(ok.body.total).toBe('90.000');

    const bad = await create({
      clientRequestId: randomUUID(),
      items: [{ variantId, quantity: 1 }],
      delivery,
      couponCode: 'INCONNU',
    });
    expect(bad.status).toBe(400);
  });

  it('calcule les frais de livraison après la remise, comme le récapitulatif affiché', async () => {
    const variantId = await variant(5, '100.000');
    await prisma.coupon.create({
      data: { code: 'SOUS100', type: 'AMOUNT', value: '20' },
    });
    await prisma.shopSettings.upsert({
      where: { id: 'shop' },
      create: { id: 'shop', defaultFee: '7.000', freeAbove: '90.000' },
      update: {
        defaultFee: '7.000',
        freeAbove: '90.000',
        feePerGovernorate: Prisma.JsonNull,
      },
    });
    try {
      // Sous-total 100 (gratuit), mais 100 - 20 = 80 (sous le seuil) :
      // les frais doivent être calculés sur l'après-remise, pas sur 100.
      const response = await create({
        clientRequestId: randomUUID(),
        items: [{ variantId, quantity: 1 }],
        delivery,
        couponCode: 'SOUS100',
      });
      expect(response.status).toBe(201);
      // 100 - 20 + 7 = 87.000
      expect(response.body.total).toBe('87.000');
    } finally {
      await prisma.shopSettings.deleteMany();
    }
  });

  it('un code à usage unique utilisé deux fois en parallèle ne réussit qu’une fois', async () => {
    const variantId = await variant(5, '100.000');
    await prisma.coupon.create({
      data: { code: 'UNIQUE1', type: 'AMOUNT', value: '5', usageLimit: 1 },
    });
    const bodyFor = () => ({
      clientRequestId: randomUUID(),
      items: [{ variantId, quantity: 1 }],
      delivery,
      couponCode: 'UNIQUE1',
    });

    const [a, b] = await Promise.all([create(bodyFor()), create(bodyFor())]);
    const statuses = [a.status, b.status].sort();
    expect(statuses).toEqual([201, 409]);

    const coupon = await prisma.coupon.findUniqueOrThrow({
      where: { code: 'UNIQUE1' },
    });
    expect(coupon.usedCount).toBe(1);
  });

  it('refuse un POST sans l’origine et le jeton CSRF attendus', async () => {
    const variantId = await variant();
    await request(app.getHttpServer())
      .post('/api/orders')
      .send({ clientRequestId: randomUUID(), items: [{ variantId, quantity: 1 }], delivery })
      .expect(403);
  });
});
