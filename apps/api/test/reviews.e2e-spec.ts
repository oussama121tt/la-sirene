// Avis clients (4.6) : un seul par produit, achat vérifié, modération,
// rien de visible avant publication, texte brut jamais interprété, droits
// ADMIN/EMPLOYE (voir l'amendement des rôles).
import { randomUUID } from 'node:crypto';
import { NestFastifyApplication } from '@nestjs/platform-fastify';
import request from 'supertest';
import { hashPassword } from '../src/auth/password.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createClient, createUser } from './admin-helpers.js';
import { resetCatalog } from './catalog-reset.js';
import { createTestApp } from './create-test-app.js';

const SHOP = 'http://localhost:3000';
const PASSWORD = 'MotDePasse1';

describe('Avis clients (e2e)', () => {
  let app: NestFastifyApplication;
  let prisma: PrismaService;
  let shopAgent: ReturnType<typeof request.agent>;
  let shopCsrf: string;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    shopAgent = request.agent(app.getHttpServer());
    const csrf = await shopAgent.get('/api/csrf').set('Origin', SHOP);
    shopCsrf = csrf.body.csrfToken;
  });

  beforeEach(async () => {
    await resetCatalog(prisma);
    await prisma.review.deleteMany();
    await prisma.auditLog.deleteMany();
    await prisma.customerSession.deleteMany();
    await prisma.customer.deleteMany();
  });

  afterAll(async () => {
    await resetCatalog(prisma);
    await app.close();
  });

  function shop(method: 'get' | 'post' | 'patch', url: string) {
    return shopAgent[method](url)
      .set('Origin', SHOP)
      .set('X-CSRF-Token', shopCsrf);
  }

  async function product(name = 'Canne Akami') {
    return prisma.product.create({
      data: {
        name,
        slug: `${name.toLowerCase().replace(/\s+/g, '-')}-${randomUUID()}`,
        status: 'ACTIVE',
        variants: {
          create: { sku: `SKU-${randomUUID()}`, label: 'Unique', price: '49.900', stock: 5 },
        },
      },
      include: { variants: true },
    });
  }

  async function customer(verified = true) {
    const row = await prisma.customer.create({
      data: {
        fullName: 'Amira Ben Salah',
        email: `c-${randomUUID()}@example.com`,
        passwordHash: await hashPassword(PASSWORD),
        emailVerifiedAt: verified ? new Date() : null,
      },
    });
    const agent = request.agent(app.getHttpServer());
    const csrf = await agent.get('/api/csrf').set('Origin', SHOP);
    const csrfToken: string = csrf.body.csrfToken;
    await agent
      .post('/api/account/login')
      .set('Origin', SHOP)
      .set('X-CSRF-Token', csrfToken)
      .send({ email: row.email, password: PASSWORD })
      .expect(200);
    return {
      row,
      send: (method: 'get' | 'post' | 'patch', url: string) =>
        agent[method](url).set('Origin', SHOP).set('X-CSRF-Token', csrfToken),
    };
  }

  async function deliveredOrder(customerId: string, variantId: string) {
    return prisma.order.create({
      data: {
        clientRequestId: randomUUID(),
        payloadHash: 'x',
        status: 'DELIVERED',
        fullName: 'Amira Ben Salah',
        phone: '22345678',
        governorate: 'Tunis',
        city: 'Tunis',
        address: '1 rue Test',
        subtotal: '49.900',
        deliveryFee: '0',
        total: '49.900',
        customerId,
        items: {
          create: {
            variantId,
            productSlug: 'x',
            productName: 'x',
            sku: 'x',
            unitPrice: '49.900',
            quantity: 1,
          },
        },
      },
    });
  }

  it('un avis par produit : la deuxième tentative est refusée', async () => {
    const p = await product();
    const c = await customer();
    await c
      .send('post', '/api/reviews')
      .send({ productId: p.id, rating: 5, body: 'Très bonne canne, solide et légère.' })
      .expect(201);
    await c
      .send('post', '/api/reviews')
      .send({ productId: p.id, rating: 4, body: 'Deuxième tentative sur le même produit.' })
      .expect(409);
  });

  it('achat vérifié seulement si une commande livrée contient le produit', async () => {
    const p1 = await product('Canne A');
    const p2 = await product('Canne B');
    const c = await customer();
    await deliveredOrder(c.row.id, p1.variants[0].id);

    const withPurchase = await c
      .send('post', '/api/reviews')
      .send({ productId: p1.id, rating: 5, body: 'Achetée et livrée, je confirme la qualité.' })
      .expect(201);
    expect(withPurchase.body.verifiedPurchase).toBe(true);

    const withoutPurchase = await c
      .send('post', '/api/reviews')
      .send({ productId: p2.id, rating: 5, body: 'Jamais achetée celle-ci mais je donne un avis.' })
      .expect(201);
    expect(withoutPurchase.body.verifiedPurchase).toBe(false);
  });

  it('rien de visible avant publication ; la modération approuve ou refuse', async () => {
    const p = await product();
    const c = await customer();
    const created = await c
      .send('post', '/api/reviews')
      .send({ productId: p.id, rating: 3, body: 'Avis en attente de modération, correct.' })
      .expect(201);

    const beforePublic = await shop('get', `/api/reviews?product=${p.slug}`).expect(200);
    expect(beforePublic.body.total).toBe(0);

    const employe = await createUser(prisma, 'EMPLOYE');
    const admin = await createClient(app);
    await admin.login(employe.email).expect(200);

    const pending = await admin.agent
      .get('/api/admin/reviews?status=PENDING')
      .set('Origin', 'http://localhost:3002')
      .expect(200);
    expect(pending.body.items.some((r: { id: string }) => r.id === created.body.id)).toBe(true);

    await admin.agent
      .patch(`/api/admin/reviews/${created.body.id}/approve`)
      .set('Origin', 'http://localhost:3002')
      .set('X-CSRF-Token', admin.csrfToken)
      .expect(200);

    const afterApprove = await shop('get', `/api/reviews?product=${p.slug}`).expect(200);
    expect(afterApprove.body.total).toBe(1);

    const updated = await prisma.product.findUniqueOrThrow({ where: { id: p.id } });
    expect(updated.reviewsCount).toBe(1);
    expect(updated.reviewsSum).toBe(3);

    const reason = 'Contenu hors sujet.';
    await admin.agent
      .patch(`/api/admin/reviews/${created.body.id}/reject`)
      .set('Origin', 'http://localhost:3002')
      .set('X-CSRF-Token', admin.csrfToken)
      .send({ reason })
      .expect(200);

    const afterReject = await shop('get', `/api/reviews?product=${p.slug}`).expect(200);
    expect(afterReject.body.total).toBe(0);

    const rejected = await prisma.review.findUniqueOrThrow({ where: { id: created.body.id } });
    expect(rejected.rejectReason).toBe(reason);
    const afterRejectProduct = await prisma.product.findUniqueOrThrow({ where: { id: p.id } });
    expect(afterRejectProduct.reviewsCount).toBe(0);
  });

  it('le texte est stocké brut et renvoyé tel quel, jamais interprété', async () => {
    const p = await product();
    const c = await customer();
    const body = 'Avis avec balises <b>gras</b> et <script>alert(1)</script> non interprétées.';
    const created = await c
      .send('post', '/api/reviews')
      .send({ productId: p.id, rating: 5, body })
      .expect(201);
    expect(created.body.body).toBe(body);

    const stored = await prisma.review.findUniqueOrThrow({ where: { id: created.body.id } });
    expect(stored.body).toBe(body);
  });

  it('droits : client non connecté refusé, EMPLOYE peut modérer, client ne peut pas', async () => {
    const p = await product();

    await shop('post', '/api/reviews')
      .send({ productId: p.id, rating: 5, body: 'Je ne suis pas connecté du tout.' })
      .expect(401);

    const c = await customer();
    await c.send('get', '/api/admin/reviews').expect(401);

    const employe = await createUser(prisma, 'EMPLOYE');
    const admin = await createClient(app);
    await admin.login(employe.email).expect(200);
    await admin.agent
      .get('/api/admin/reviews')
      .set('Origin', 'http://localhost:3002')
      .expect(200);
  });
});
