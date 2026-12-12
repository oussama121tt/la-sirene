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

  // La clé d'idempotence est l'en-tête Idempotency-Key, jamais un champ du
  // corps (même convention que /api/stock/*) : un UUID par défaut, pour
  // qu'un test qui n'étudie pas le rejeu n'ait pas à en fournir un.
  function create(body: Record<string, unknown>, key: string = randomUUID()) {
    return agent
      .post('/api/orders')
      .set('Origin', SHOP)
      .set('X-CSRF-Token', csrfToken)
      .set('Idempotency-Key', key)
      .send(body)
      .expect((res) => res);
  }

  it('crée la commande, décrémente le stock, et chiffre le total côté serveur', async () => {
    const variantId = await variant(5, '49.900');

    const response = await create({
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
      items: [{ variantId, quantity: 1 }],
      delivery: { ...delivery, phone: '+216 22 345 678' },
    }).then((res) => expect(res.status).toBe(201));
    const order = await prisma.order.findFirstOrThrow();
    expect(order.phone).toBe('22345678');
  });

  it('refuse si le panier a changé (stock insuffisant)', async () => {
    const variantId = await variant(1);
    const response = await create({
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

  it('rejoue la même commande pour une même Idempotency-Key, sans décrémenter deux fois', async () => {
    const variantId = await variant(5);
    const key = randomUUID();
    const body = { items: [{ variantId, quantity: 2 }], delivery };

    const first = await create(body, key);
    const second = await create(body, key);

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

  it('rejoue la commande même si le temps de remplissage (anti-spam) diffère', async () => {
    const variantId = await variant(5);
    const key = randomUUID();
    const items = [{ variantId, quantity: 1 }];

    const first = await create(
      { items, delivery, filledIn: 4000, website: '' },
      key,
    );
    const retry = await create(
      { items, delivery, filledIn: 9500, website: '' },
      key,
    );

    expect(first.status).toBe(201);
    expect(retry.status).toBe(201);
    expect(retry.body).toEqual(first.body);
    expect(await prisma.order.count()).toBe(1);
  });

  it('refuse (409) la même clé réutilisée pour une commande différente', async () => {
    const variantId = await variant(5);
    const key = randomUUID();
    await create({ items: [{ variantId, quantity: 1 }], delivery }, key).then(
      (res) => expect(res.status).toBe(201),
    );

    const second = await create(
      { items: [{ variantId, quantity: 2 }], delivery },
      key,
    );
    expect(second.status).toBe(409);
    expect(await prisma.order.count()).toBe(1);
  });

  it('ne renvoie pas une seconde fois l’e-mail de confirmation en cas de rejeu', async () => {
    const variantId = await variant(5);
    const key = randomUUID();
    const body = {
      items: [{ variantId, quantity: 1 }],
      delivery,
      email: 'client@exemple.com',
    };
    // Compte avant, pas après : rien ne vide emailLog entre les tests.
    const before = await prisma.emailLog.count({
      where: { template: 'commande-recue' },
    });

    const first = await create(body, key);
    const second = await create(body, key);

    expect(first.status).toBe(201);
    expect(second.status).toBe(201);
    expect(await prisma.order.count()).toBe(1);
    const after = await prisma.emailLog.count({
      where: { template: 'commande-recue' },
    });
    expect(after - before).toBe(1);
  });

  it('deux envois simultanés avec la même clé ne créent qu’une commande', async () => {
    const variantId = await variant(5);
    const key = randomUUID();
    const body = { items: [{ variantId, quantity: 2 }], delivery };

    const [a, b] = await Promise.all([create(body, key), create(body, key)]);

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
    const bodyFor = () => ({ items: [{ variantId, quantity: 1 }], delivery });

    const [a, b] = await Promise.all([create(bodyFor()), create(bodyFor())]);
    const statuses = [a.status, b.status].sort();
    expect(statuses).toEqual([201, 409]);
    expect(await prisma.order.count()).toBe(1);
  });

  it('refuse une ligne de panier répétée pour le même article', async () => {
    const variantId = await variant();
    const response = await create({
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
    const response = await create({ items: [{ variantId, quantity: 1 }] });
    expect(response.status).toBe(400);
  });

  it('refuse un en-tête Idempotency-Key manquant ou invalide', async () => {
    const variantId = await variant();
    const missing = await agent
      .post('/api/orders')
      .set('Origin', SHOP)
      .set('X-CSRF-Token', csrfToken)
      .send({ items: [{ variantId, quantity: 1 }], delivery });
    expect(missing.status).toBe(400);

    const invalid = await create(
      { items: [{ variantId, quantity: 1 }], delivery },
      'pas-un-uuid',
    );
    expect(invalid.status).toBe(400);
  });

  it('refuse (plutôt que d’ignorer silencieusement) un prix envoyé par le navigateur', async () => {
    const variantId = await variant(5, '49.900');
    // OrderItemDto n'a pas de champ prix : forbidNonWhitelisted (main.ts)
    // rejette la requête plutôt que de la laisser passer avec un champ
    // qu'elle ignorerait sans le dire.
    const response = await create({
      items: [{ variantId, quantity: 1, price: '0.001' }],
      delivery,
    });
    expect(response.status).toBe(400);
    expect(await prisma.order.count()).toBe(0);

    // Sans ce champ, le prix vient uniquement de la base.
    const ok = await create({ items: [{ variantId, quantity: 1 }], delivery });
    expect(ok.status).toBe(201);
    expect(ok.body.total).toBe('49.900');
  });

  it('applique un code promo valide, et refuse un code inconnu', async () => {
    const variantId = await variant(5, '100.000');
    await prisma.coupon.create({
      data: { code: 'BIENVENUE10', type: 'PERCENT', value: '10' },
    });

    const ok = await create({
      items: [{ variantId, quantity: 1 }],
      delivery,
      couponCode: 'bienvenue10',
    });
    expect(ok.status).toBe(201);
    expect(ok.body.total).toBe('90.000');

    const bad = await create({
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

  describe('code à usage unique épuisé', () => {
    const EXHAUSTED = 'Ce code promo n’est plus disponible.';

    async function scenario() {
      const variantId = await variant(5, '100.000');
      await prisma.coupon.create({
        data: { code: 'UNIQUE1', type: 'AMOUNT', value: '5', usageLimit: 1 },
      });
      const bodyFor = () => ({
        items: [{ variantId, quantity: 1 }],
        delivery,
        couponCode: 'UNIQUE1',
      });
      return bodyFor;
    }

    async function expectOneDiscountedOne(
      results: { status: number; body: { message?: string } }[],
    ) {
      expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
      const refused = results.find((r) => r.status === 409)!;
      expect(refused.body.message).toBe(EXHAUSTED);
      const orders = await prisma.order.findMany({
        where: { couponCode: 'UNIQUE1' },
      });
      // Exactement une commande porte la remise ; l'autre n'existe pas.
      expect(orders).toHaveLength(1);
      expect(orders[0].discountAmount?.toFixed(3)).toBe('5.000');
      expect(await prisma.order.count()).toBe(1);
      const coupon = await prisma.coupon.findUniqueOrThrow({
        where: { code: 'UNIQUE1' },
      });
      expect(coupon.usedCount).toBe(1);
    }

    it('en parallèle : une seule commande réussit, l’autre reçoit 409 et le même message', async () => {
      const bodyFor = await scenario();
      const results = await Promise.all([create(bodyFor()), create(bodyFor())]);
      await expectOneDiscountedOne(results);
    });

    it('après coup : même statut, même message, aucune remise', async () => {
      const bodyFor = await scenario();
      const first = await create(bodyFor());
      const second = await create(bodyFor());
      await expectOneDiscountedOne([first, second]);
    });
  });

  it('refuse un POST sans l’origine et le jeton CSRF attendus', async () => {
    const variantId = await variant();
    await request(app.getHttpServer())
      .post('/api/orders')
      .set('Idempotency-Key', randomUUID())
      .send({ items: [{ variantId, quantity: 1 }], delivery })
      .expect(403);
  });

  describe('anti-abus (4.3)', () => {
    it('refuse silencieusement une commande dont le honeypot est rempli', async () => {
      const variantId = await variant();
      const response = await create({
        items: [{ variantId, quantity: 1 }],
        delivery,
        website: 'http://spam.exemple.com',
      });
      expect(response.status).toBe(400);
      expect(await prisma.order.count()).toBe(0);
    });

    it('refuse une 4e commande en attente pour le même numéro', async () => {
      const variantId = await variant(10);
      const phone = '29887766';
      for (let i = 0; i < 3; i += 1) {
        const ok = await create({
          items: [{ variantId, quantity: 1 }],
          delivery: { ...delivery, phone },
        });
        expect(ok.status).toBe(201);
      }
      const fourth = await create({
        items: [{ variantId, quantity: 1 }],
        delivery: { ...delivery, phone },
      });
      expect(fourth.status).toBe(429);
      expect(await prisma.order.count()).toBe(3);
    });

    it('refuse un montant qui dépasse le maximum configuré', async () => {
      const variantId = await variant(5, '500.000');
      await prisma.shopSettings.upsert({
        where: { id: 'shop' },
        create: { id: 'shop', maxOrderAmount: '400.000' },
        update: { maxOrderAmount: '400.000' },
      });
      try {
        const response = await create({
          items: [{ variantId, quantity: 1 }],
          delivery,
        });
        expect(response.status).toBe(400);
        expect(await prisma.order.count()).toBe(0);
      } finally {
        await prisma.shopSettings.deleteMany();
      }
    });

    it('crée une notification (cloche admin) pour chaque nouvelle commande, jamais pour un rejeu', async () => {
      const variantId = await variant(5);
      const key = randomUUID();
      const body = { items: [{ variantId, quantity: 1 }], delivery };

      await create(body, key).then((res) => expect(res.status).toBe(201));
      await create(body, key).then((res) => expect(res.status).toBe(201));

      const order = await prisma.order.findFirstOrThrow();
      const count = await prisma.adminNotification.count({
        where: { type: 'NEW_ORDER', orderId: order.id },
      });
      expect(count).toBe(1);
    });
  });
});
