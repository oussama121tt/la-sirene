// Compte client : connexion par code SMS (fixe en test, voir otp.service.ts),
// profil, adresses, et rattachement des commandes d'invité déjà passées.
import { randomUUID } from 'node:crypto';
import { NestFastifyApplication } from '@nestjs/platform-fastify';
import request from 'supertest';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { resetCatalog } from './catalog-reset.js';
import { createTestApp } from './create-test-app.js';

const SHOP = 'http://localhost:3000';
const TEST_CODE = '123456';

describe('Compte client (e2e)', () => {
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
    await prisma.otpCode.deleteMany();
    await prisma.customerAddress.deleteMany();
    await prisma.customerSession.deleteMany();
    await prisma.customer.deleteMany();
  });

  function post(path: string, body?: Record<string, unknown>) {
    const req = agent.post(path).set('Origin', SHOP).set('X-CSRF-Token', csrfToken);
    return body ? req.send(body) : req.send();
  }

  it('refuse un code incorrect puis accepte le bon code', async () => {
    const phone = '22345678';
    await post('/api/account/otp/start', { phone }).expect(204);

    const wrong = await post('/api/account/login', { phone, code: '000000' });
    expect(wrong.status).toBe(400);

    const ok = await post('/api/account/login', { phone, code: TEST_CODE });
    expect(ok.status).toBe(200);
    expect(ok.body).toEqual({
      id: expect.any(String),
      fullName: null,
      phone,
      email: null,
    });
    const cookies = [ok.headers['set-cookie']].flat();
    expect(cookies.some((c) => c?.startsWith('customer_session='))).toBe(true);
  });

  it('rattache les commandes d’invité déjà passées avec ce numéro', async () => {
    const phone = '22349999';
    const product = await prisma.product.create({
      data: {
        name: 'Canne Akami',
        slug: `canne-akami-${randomUUID()}`,
        status: 'ACTIVE',
        variants: { create: { sku: `AKA-${randomUUID()}`, label: '2,40 m', price: '49.900', stock: 5 } },
      },
      include: { variants: true },
    });
    await post('/api/orders', {
      items: [{ variantId: product.variants[0].id, quantity: 1 }],
      delivery: {
        fullName: 'Amine Ben Salah',
        phone,
        governorate: 'Tunis',
        city: 'Tunis',
        address: '12 rue de la Liberté',
      },
    })
      .set('Idempotency-Key', randomUUID())
      .expect(201);

    await post('/api/account/otp/start', { phone }).expect(204);
    const login = await post('/api/account/login', { phone, code: TEST_CODE }).expect(200);

    const orders = await agent.get('/api/account/orders').set('Origin', SHOP);
    expect(orders.status).toBe(200);
    expect(orders.body).toHaveLength(1);
    expect(orders.body[0].total).toBe('49.900');

    const linked = await prisma.order.findFirst({ where: { phone } });
    expect(linked?.customerId).toBe(login.body.id);
  });

  it('rattache à la création une commande passée alors que le client est connecté', async () => {
    const phone = '22347777';
    await post('/api/account/otp/start', { phone }).expect(204);
    const login = await post('/api/account/login', { phone, code: TEST_CODE }).expect(200);

    const product = await prisma.product.create({
      data: {
        name: 'Canne Akami',
        slug: `canne-akami-${randomUUID()}`,
        status: 'ACTIVE',
        variants: { create: { sku: `AKA-${randomUUID()}`, label: '2,40 m', price: '29.900', stock: 5 } },
      },
      include: { variants: true },
    });
    // Livré à une autre personne : seule la session (le cookie), jamais le
    // téléphone de livraison, détermine le rattachement au compte.
    await post('/api/orders', {
      items: [{ variantId: product.variants[0].id, quantity: 1 }],
      delivery: {
        fullName: 'Un proche',
        phone: '22348888',
        governorate: 'Tunis',
        city: 'Tunis',
        address: '3 rue des Pêcheurs',
      },
    })
      .set('Idempotency-Key', randomUUID())
      .expect(201);

    const orders = await agent.get('/api/account/orders').set('Origin', SHOP);
    expect(orders.body).toHaveLength(1);

    const created = await prisma.order.findFirstOrThrow({
      where: { phone: '22348888' },
    });
    expect(created.customerId).toBe(login.body.id);
  });

  it('refuse un sixième envoi dans l’heure pour le même numéro', async () => {
    const phone = '22349876';
    for (let i = 0; i < 5; i += 1) {
      await post('/api/account/otp/start', { phone }).expect(204);
      await prisma.otpCode.updateMany({
        where: { phone },
        data: { createdAt: new Date(Date.now() - 61_000) },
      });
    }
    await post('/api/account/otp/start', { phone }).expect(429);
  });

  it('expose le profil et les adresses seulement au client connecté', async () => {
    const phone = '22341111';
    await post('/api/account/otp/start', { phone }).expect(204);
    await post('/api/account/login', { phone, code: TEST_CODE }).expect(200);

    const me = await agent.get('/api/account/me').set('Origin', SHOP);
    expect(me.status).toBe(200);
    expect(me.body.phone).toBe(phone);

    const patch = await agent
      .patch('/api/account/me')
      .set('Origin', SHOP)
      .set('X-CSRF-Token', csrfToken)
      .send({ fullName: 'Amine Ben Salah' });
    expect(patch.status).toBe(200);
    expect(patch.body.fullName).toBe('Amine Ben Salah');

    const created = await post('/api/account/addresses', {
      fullName: 'Amine Ben Salah',
      phone,
      governorate: 'Tunis',
      city: 'Tunis',
      address: '12 rue de la Liberté',
    });
    expect(created.status).toBe(201);
    expect(created.body.isDefault).toBe(true);

    const list = await agent.get('/api/account/addresses').set('Origin', SHOP);
    expect(list.body).toHaveLength(1);

    await post('/api/account/logout').expect(204);
    await agent.get('/api/account/me').set('Origin', SHOP).expect(401);
  });

  it('refuse l’accès aux adresses sans session', async () => {
    await agent
      .get('/api/account/addresses')
      .set('Origin', SHOP)
      .expect(401);
  });

  it('bloque après 5 essais, même avec le bon code au 6e essai', async () => {
    const phone = '22342222';
    await post('/api/account/otp/start', { phone }).expect(204);

    for (let i = 0; i < 5; i += 1) {
      await post('/api/account/login', { phone, code: '000000' }).expect(400);
    }
    const locked = await post('/api/account/login', { phone, code: TEST_CODE });
    expect(locked.status).toBe(400);
    expect(locked.body.code).toBe('CODE_INVALIDE');
  });

  it('refuse un nouvel envoi avant le délai, et invalide le code précédent', async () => {
    const phone = '22346666';
    await post('/api/account/otp/start', { phone }).expect(204);
    const first = await prisma.otpCode.findFirstOrThrow({ where: { phone } });

    await post('/api/account/otp/start', { phone }).expect(429);

    await prisma.otpCode.update({
      where: { id: first.id },
      data: { createdAt: new Date(Date.now() - 61_000) },
    });
    await post('/api/account/otp/start', { phone }).expect(204);

    const refreshedFirst = await prisma.otpCode.findUniqueOrThrow({
      where: { id: first.id },
    });
    expect(refreshedFirst.consumedAt).not.toBeNull();
  });

  it('un client ne peut pas lire ou modifier l’adresse d’un autre', async () => {
    const phoneA = '22343333';
    await post('/api/account/otp/start', { phone: phoneA }).expect(204);
    await post('/api/account/login', { phone: phoneA, code: TEST_CODE }).expect(200);
    const address = await post('/api/account/addresses', {
      fullName: 'Client A',
      phone: phoneA,
      governorate: 'Tunis',
      city: 'Tunis',
      address: '1 rue A',
    }).expect(201);

    const phoneB = '22344444';
    await post('/api/account/otp/start', { phone: phoneB }).expect(204);
    await post('/api/account/login', { phone: phoneB, code: TEST_CODE }).expect(200);

    await agent
      .patch(`/api/account/addresses/${address.body.id}`)
      .set('Origin', SHOP)
      .set('X-CSRF-Token', csrfToken)
      .send({
        fullName: 'Pirate',
        phone: phoneB,
        governorate: 'Tunis',
        city: 'Tunis',
        address: '2 rue B',
      })
      .expect(404);
    await agent
      .delete(`/api/account/addresses/${address.body.id}`)
      .set('Origin', SHOP)
      .set('X-CSRF-Token', csrfToken)
      .expect(404);
  });

  it('refuse une sixième adresse', async () => {
    const phone = '22345555';
    await post('/api/account/otp/start', { phone }).expect(204);
    await post('/api/account/login', { phone, code: TEST_CODE }).expect(200);
    const address = {
      fullName: 'Amine Ben Salah',
      phone,
      governorate: 'Tunis',
      city: 'Tunis',
      address: '1 rue de la Liberté',
    };
    for (let i = 0; i < 5; i += 1) {
      await post('/api/account/addresses', address).expect(201);
    }
    await post('/api/account/addresses', address).expect(400);
  });
});
