import { randomUUID } from 'node:crypto';
import { NestFastifyApplication } from '@nestjs/platform-fastify';
import request from 'supertest';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createClient, createUser } from './admin-helpers.js';
import { resetCatalog } from './catalog-reset.js';
import { createTestApp } from './create-test-app.js';

const SHOP = 'http://localhost:3000';
const ADMIN_ORIGIN = 'http://localhost:3002';

describe('Commandes et codes promo dans l’admin (e2e)', () => {
  let app: NestFastifyApplication;
  let prisma: PrismaService;
  let admin: Awaited<ReturnType<typeof createClient>>;
  let shopAgent: ReturnType<typeof request.agent>;
  let shopCsrf: string;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    await prisma.adminUser.deleteMany();
    const user = await createUser(prisma, 'ADMIN');
    admin = await createClient(app);
    await admin.login(user.email).expect(200);
    shopAgent = request.agent(app.getHttpServer());
    const csrf = await shopAgent.get('/api/csrf').set('Origin', SHOP);
    shopCsrf = csrf.body.csrfToken;
  });

  beforeEach(async () => {
    await resetCatalog(prisma);
    await prisma.auditLog.deleteMany();
    await prisma.coupon.deleteMany();
  });

  afterAll(async () => {
    await resetCatalog(prisma);
    await app.close();
  });

  const send = (method: 'patch' | 'post' | 'get', url: string) =>
    admin.agent[method](url)
      .set('Origin', ADMIN_ORIGIN)
      .set('X-CSRF-Token', admin.csrfToken);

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

  async function placeOrder(variantId: string, quantity = 1, email?: string) {
    await shopAgent
      .post('/api/orders')
      .set('Origin', SHOP)
      .set('X-CSRF-Token', shopCsrf)
      .set('Idempotency-Key', randomUUID())
      .send({
        items: [{ variantId, quantity }],
        delivery: {
          fullName: 'Amine Ben Salah',
          phone: '22345678',
          governorate: 'Tunis',
          city: 'Tunis',
          address: '12 rue de la Liberté',
        },
        email,
      })
      .expect(201);
    return prisma.order.findFirstOrThrow({ orderBy: { createdAt: 'desc' } });
  }

  it('liste les commandes avec les compteurs par statut', async () => {
    const variantId = await variant();
    await placeOrder(variantId);
    await placeOrder(variantId);

    const res = await send('get', '/api/admin/orders').expect(200);
    expect(res.body.total).toBe(2);
    expect(res.body.counts.PENDING).toBe(2);
  });

  it('cherche par numéro, nom ou téléphone', async () => {
    const variantId = await variant();
    const order = await placeOrder(variantId);

    const byPhone = await send('get', '/api/admin/orders?search=22345678').expect(200);
    expect(byPhone.body.total).toBe(1);

    const bySeq = await send('get', `/api/admin/orders?search=${order.seq}`).expect(200);
    expect(bySeq.body.total).toBe(1);
  });

  it('refuse une transition interdite et accepte la permise', async () => {
    const variantId = await variant();
    const order = await placeOrder(variantId);

    await send('patch', `/api/admin/orders/${order.id}/status`)
      .send({ to: 'DELIVERED' })
      .expect(409);

    const ok = await send('patch', `/api/admin/orders/${order.id}/status`)
      .send({ to: 'CONFIRMED' })
      .expect(200);
    expect(ok.body.status).toBe('CONFIRMED');
  });

  it('remet les articles en stock à l’annulation, une seule fois', async () => {
    const variantId = await variant(5);
    const order = await placeOrder(variantId, 2);

    const afterOrder = await prisma.productVariant.findUniqueOrThrow({
      where: { id: variantId },
      select: { stock: true },
    });
    expect(afterOrder.stock).toBe(3);

    await send('patch', `/api/admin/orders/${order.id}/status`)
      .send({ to: 'CANCELLED', reason: 'customer_cancelled' })
      .expect(200);

    const afterCancel = await prisma.productVariant.findUniqueOrThrow({
      where: { id: variantId },
      select: { stock: true },
    });
    expect(afterCancel.stock).toBe(5);

    // Rejouer l'annulation (déjà CANCELLED) : transition interdite, aucun
    // second remboursement de stock.
    await send('patch', `/api/admin/orders/${order.id}/status`)
      .send({ to: 'CANCELLED', reason: 'customer_cancelled' })
      .expect(409);

    const afterRepeat = await prisma.productVariant.findUniqueOrThrow({
      where: { id: variantId },
      select: { stock: true },
    });
    expect(afterRepeat.stock).toBe(5);
  });

  it('ne remet pas en stock quand « restock » est explicitement refusé', async () => {
    const variantId = await variant(5);
    const order = await placeOrder(variantId, 2);

    await send('patch', `/api/admin/orders/${order.id}/status`)
      .send({ to: 'CANCELLED', reason: 'other', note: 'Corrigé à la main', restock: false })
      .expect(200);

    const stock = await prisma.productVariant.findUniqueOrThrow({
      where: { id: variantId },
      select: { stock: true },
    });
    expect(stock.stock).toBe(3);
  });

  it('marque la commande payée au passage à « Livrée »', async () => {
    const variantId = await variant();
    const order = await placeOrder(variantId);

    await send('patch', `/api/admin/orders/${order.id}/status`)
      .send({ to: 'CONFIRMED' })
      .expect(200);
    await send('patch', `/api/admin/orders/${order.id}/status`)
      .send({ to: 'PREPARING' })
      .expect(200);
    await send('patch', `/api/admin/orders/${order.id}/status`)
      .send({ to: 'SHIPPED' })
      .expect(200);
    const delivered = await send('patch', `/api/admin/orders/${order.id}/status`)
      .send({ to: 'DELIVERED' })
      .expect(200);

    expect(delivered.body.paymentStatus).toBe('PAID');
  });

  it('refuse deux écritures simultanées sur la même commande', async () => {
    const variantId = await variant();
    const order = await placeOrder(variantId);

    const [first, second] = await Promise.all([
      send('patch', `/api/admin/orders/${order.id}/status`).send({ to: 'CONFIRMED' }),
      send('patch', `/api/admin/orders/${order.id}/status`).send({ to: 'CANCELLED', reason: 'other', note: 'x' }),
    ]);
    const statuses = [first.status, second.status].sort();
    expect(statuses).toEqual([200, 409]);
  });

  it('accepte et affiche les notes internes', async () => {
    const variantId = await variant();
    const order = await placeOrder(variantId);

    await send('post', `/api/admin/orders/${order.id}/notes`)
      .send({ text: 'Client à rappeler avant livraison.' })
      .expect(200);

    const detail = await send('get', `/api/admin/orders/${order.id}`).expect(200);
    expect(detail.body.internalNotes).toHaveLength(1);
    expect(detail.body.internalNotes[0].text).toBe('Client à rappeler avant livraison.');
  });

  it('EMPLOYE a les mêmes droits que ADMIN sur les commandes', async () => {
    const employe = await createUser(prisma, 'EMPLOYE');
    const employeClient = await createClient(app);
    await employeClient.login(employe.email).expect(200);

    const variantId = await variant();
    const order = await placeOrder(variantId);

    await employeClient.agent
      .patch(`/api/admin/orders/${order.id}/status`)
      .set('Origin', ADMIN_ORIGIN)
      .set('X-CSRF-Token', employeClient.csrfToken)
      .send({ to: 'CONFIRMED' })
      .expect(200);
  });

  it('crée, liste et désactive un code promo', async () => {
    const created = await send('post', '/api/admin/coupons')
      .send({ code: 'saint15', type: 'PERCENT', value: '15' })
      .expect(201);
    expect(created.body.code).toBe('SAINT15');
    expect(created.body.active).toBe(true);

    const list = await send('get', '/api/admin/coupons').expect(200);
    expect(list.body).toHaveLength(1);

    const disabled = await send('patch', `/api/admin/coupons/${created.body.id}`)
      .send({ active: false })
      .expect(200);
    expect(disabled.body.active).toBe(false);
  });

  it('refuse un pourcentage hors de 1 à 100', async () => {
    await send('post', '/api/admin/coupons')
      .send({ code: 'TROPGROS', type: 'PERCENT', value: '150' })
      .expect(400);
  });

  it('refuse un code déjà utilisé', async () => {
    await send('post', '/api/admin/coupons')
      .send({ code: 'UNIQUE1', type: 'AMOUNT', value: '10.000' })
      .expect(201);
    await send('post', '/api/admin/coupons')
      .send({ code: 'UNIQUE1', type: 'AMOUNT', value: '20.000' })
      .expect(409);
  });
});
