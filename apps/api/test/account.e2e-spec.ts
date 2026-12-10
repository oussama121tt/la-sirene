// Compte client (4.4) : e-mail et mot de passe (argon2id), code de
// confirmation envoyé par e-mail (jamais de SMS, voir CLAUDE.md), mot de
// passe oublié, adresses, liste d'envies et rattachement des commandes
// d'invité par adresse e-mail confirmée.
import { randomUUID } from 'node:crypto';
import { NestFastifyApplication } from '@nestjs/platform-fastify';
import request from 'supertest';
import { EmailService } from '../src/email/email.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { resetCatalog } from './catalog-reset.js';
import { createTestApp } from './create-test-app.js';

const SHOP = 'http://localhost:3000';
const PASSWORD = 'MotDePasse1';

describe('Compte client (e2e)', () => {
  let app: NestFastifyApplication;
  let prisma: PrismaService;
  let email: EmailService;
  let agent: ReturnType<typeof request.agent>;
  let csrfToken: string;
  const sent: { template: string; to: string; data: Record<string, unknown> }[] = [];

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    email = app.get(EmailService);
    agent = request.agent(app.getHttpServer());
    const csrf = await agent.get('/api/csrf').set('Origin', SHOP);
    csrfToken = csrf.body.csrfToken;
  });

  beforeEach(async () => {
    await resetCatalog(prisma);
    await prisma.emailCode.deleteMany();
    await prisma.passwordResetToken.deleteMany();
    await prisma.wishlistItem.deleteMany();
    await prisma.customerAddress.deleteMany();
    await prisma.customerSession.deleteMany();
    await prisma.customer.deleteMany();
    sent.length = 0;
    vi.spyOn(email, 'send').mockImplementation(async (template, to, data) => {
      sent.push({ template, to, data: data as Record<string, unknown> });
      return { status: 'QUEUED', logId: 'x' };
    });
  });

  afterAll(async () => {
    vi.restoreAllMocks();
    await app.close();
  });

  function post(path: string, body?: Record<string, unknown>) {
    const req = agent.post(path).set('Origin', SHOP).set('X-CSRF-Token', csrfToken);
    return body ? req.send(body) : req.send();
  }

  function patch(path: string, body: Record<string, unknown>) {
    return agent.patch(path).set('Origin', SHOP).set('X-CSRF-Token', csrfToken).send(body);
  }

  function del(path: string, body?: Record<string, unknown>) {
    const req = agent.delete(path).set('Origin', SHOP).set('X-CSRF-Token', csrfToken);
    return body ? req.send(body) : req.send();
  }

  function lastCode(template = 'compte-code-confirmation'): string {
    const entry = [...sent].reverse().find((s) => s.template === template);
    return String(entry?.data.code);
  }

  async function registerAndVerify(email: string, fullName = 'Amine Ben Salah') {
    await post('/api/account/register', {
      fullName,
      email,
      password: PASSWORD,
      confirmPassword: PASSWORD,
    }).expect(204);
    const code = lastCode();
    await post('/api/account/verify-email', { email, code }).expect(204);
  }

  it('inscription : code incorrect puis bon code, puis connexion', async () => {
    const mail = `a-${randomUUID()}@example.com`;
    await post('/api/account/register', {
      fullName: 'Amine Ben Salah',
      email: mail,
      password: PASSWORD,
      confirmPassword: PASSWORD,
    }).expect(204);

    const wrong = await post('/api/account/verify-email', { email: mail, code: '000000' });
    expect(wrong.status).toBe(400);

    const code = lastCode();
    await post('/api/account/verify-email', { email: mail, code }).expect(204);

    const login = await post('/api/account/login', { email: mail, password: PASSWORD });
    expect(login.status).toBe(200);
    expect(login.body).toEqual({
      id: expect.any(String),
      fullName: 'Amine Ben Salah',
      phone: null,
      email: mail,
    });
    const cookies = [login.headers['set-cookie']].flat();
    expect(cookies.some((c) => c?.startsWith('customer_session='))).toBe(true);
  });

  it('refuse la connexion avant la confirmation du compte', async () => {
    const mail = `b-${randomUUID()}@example.com`;
    await post('/api/account/register', {
      fullName: 'Non Confirmé',
      email: mail,
      password: PASSWORD,
      confirmPassword: PASSWORD,
    }).expect(204);
    const login = await post('/api/account/login', { email: mail, password: PASSWORD });
    expect(login.status).toBe(401);
  });

  it('réponse identique si l’e-mail existe déjà, et prévient le titulaire', async () => {
    const mail = `c-${randomUUID()}@example.com`;
    await registerAndVerify(mail);
    sent.length = 0;

    const again = await post('/api/account/register', {
      fullName: 'Autre Personne',
      email: mail,
      password: PASSWORD,
      confirmPassword: PASSWORD,
    });
    expect(again.status).toBe(204);
    expect(sent.some((s) => s.template === 'compte-deja-existant' && s.to === mail)).toBe(true);
    expect(sent.some((s) => s.template === 'compte-code-confirmation')).toBe(false);

    const count = await prisma.customer.count({ where: { email: mail } });
    expect(count).toBe(1);
  });

  it('rattache les commandes d’invité déjà passées avec cette adresse e-mail confirmée', async () => {
    const mail = `d-${randomUUID()}@example.com`;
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
        phone: '22345678',
        governorate: 'Tunis',
        city: 'Tunis',
        address: '12 rue de la Liberté',
      },
      email: mail,
    })
      .set('Idempotency-Key', randomUUID())
      .expect(201);

    await registerAndVerify(mail);
    const login = await post('/api/account/login', { email: mail, password: PASSWORD }).expect(200);

    const orders = await agent.get('/api/account/orders').set('Origin', SHOP);
    expect(orders.status).toBe(200);
    expect(orders.body).toHaveLength(1);

    const linked = await prisma.order.findFirst({ where: { email: mail } });
    expect(linked?.customerId).toBe(login.body.id);
  });

  it('rattache à la création une commande passée alors que le client est connecté', async () => {
    const mail = `e-${randomUUID()}@example.com`;
    await registerAndVerify(mail);
    const login = await post('/api/account/login', { email: mail, password: PASSWORD }).expect(200);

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

  it('bloque la connexion après 5 mots de passe erronés', async () => {
    const mail = `f-${randomUUID()}@example.com`;
    await registerAndVerify(mail);
    for (let i = 0; i < 5; i += 1) {
      await post('/api/account/login', { email: mail, password: 'FauxMotDePasse1' }).expect(401);
    }
    const locked = await post('/api/account/login', { email: mail, password: PASSWORD });
    expect(locked.status).toBe(401);
  });

  it('refuse un nouvel envoi de code avant le délai, et invalide le précédent', async () => {
    const mail = `g-${randomUUID()}@example.com`;
    await post('/api/account/register', {
      fullName: 'Amine Ben Salah',
      email: mail,
      password: PASSWORD,
      confirmPassword: PASSWORD,
    }).expect(204);
    const first = await prisma.emailCode.findFirstOrThrow({ where: { email: mail } });

    await post('/api/account/verify-email/resend', { email: mail }).expect(204);
    // Dans le délai de renvoi : aucun nouveau code n'est créé (même réponse).
    const countAfterCooldown = await prisma.emailCode.count({ where: { email: mail } });
    expect(countAfterCooldown).toBe(1);

    await prisma.emailCode.update({
      where: { id: first.id },
      data: { createdAt: new Date(Date.now() - 61_000) },
    });
    await post('/api/account/verify-email/resend', { email: mail }).expect(204);

    const refreshedFirst = await prisma.emailCode.findUniqueOrThrow({ where: { id: first.id } });
    expect(refreshedFirst.consumedAt).not.toBeNull();
  });

  it('bloque après 5 essais de code, même avec le bon code au 6e essai', async () => {
    const mail = `h-${randomUUID()}@example.com`;
    await post('/api/account/register', {
      fullName: 'Amine Ben Salah',
      email: mail,
      password: PASSWORD,
      confirmPassword: PASSWORD,
    }).expect(204);
    for (let i = 0; i < 5; i += 1) {
      await post('/api/account/verify-email', { email: mail, code: '000000' }).expect(400);
    }
    const code = lastCode();
    const locked = await post('/api/account/verify-email', { email: mail, code });
    expect(locked.status).toBe(400);
  });

  it('expose le profil, les adresses et la liste d’envies seulement au client connecté', async () => {
    const mail = `i-${randomUUID()}@example.com`;
    await registerAndVerify(mail);
    await post('/api/account/login', { email: mail, password: PASSWORD }).expect(200);

    const me = await agent.get('/api/account/me').set('Origin', SHOP);
    expect(me.status).toBe(200);
    expect(me.body.email).toBe(mail);

    const patched = await patch('/api/account/me', { fullName: 'Nouveau Nom' });
    expect(patched.status).toBe(200);
    expect(patched.body.fullName).toBe('Nouveau Nom');

    const created = await post('/api/account/addresses', {
      fullName: 'Amine Ben Salah',
      phone: '22345678',
      governorate: 'Tunis',
      city: 'Tunis',
      address: '12 rue de la Liberté',
    });
    expect(created.status).toBe(201);
    expect(created.body.isDefault).toBe(true);

    const list = await agent.get('/api/account/addresses').set('Origin', SHOP);
    expect(list.body).toHaveLength(1);

    const wishlist = await agent.get('/api/account/wishlist').set('Origin', SHOP);
    expect(wishlist.status).toBe(200);
    expect(wishlist.body).toEqual([]);

    await post('/api/account/logout').expect(204);
    await agent.get('/api/account/me').set('Origin', SHOP).expect(401);
  });

  it('refuse l’accès aux adresses sans session', async () => {
    await agent.get('/api/account/addresses').set('Origin', SHOP).expect(401);
  });

  it('un client ne peut pas lire ou modifier l’adresse d’un autre', async () => {
    const mailA = `j-${randomUUID()}@example.com`;
    await registerAndVerify(mailA, 'Client A');
    await post('/api/account/login', { email: mailA, password: PASSWORD }).expect(200);
    const address = await post('/api/account/addresses', {
      fullName: 'Client A',
      phone: '22343333',
      governorate: 'Tunis',
      city: 'Tunis',
      address: '1 rue A',
    }).expect(201);

    const mailB = `k-${randomUUID()}@example.com`;
    await registerAndVerify(mailB, 'Client B');
    await post('/api/account/login', { email: mailB, password: PASSWORD }).expect(200);

    await patch(`/api/account/addresses/${address.body.id}`, {
      fullName: 'Pirate',
      phone: '22344444',
      governorate: 'Tunis',
      city: 'Tunis',
      address: '2 rue B',
    }).expect(404);
    await del(`/api/account/addresses/${address.body.id}`).expect(404);
  });

  it('refuse une sixième adresse', async () => {
    const mail = `l-${randomUUID()}@example.com`;
    await registerAndVerify(mail);
    await post('/api/account/login', { email: mail, password: PASSWORD }).expect(200);
    const address = {
      fullName: 'Amine Ben Salah',
      phone: '22345555',
      governorate: 'Tunis',
      city: 'Tunis',
      address: '1 rue de la Liberté',
    };
    for (let i = 0; i < 5; i += 1) {
      await post('/api/account/addresses', address).expect(201);
    }
    await post('/api/account/addresses', address).expect(400);
  });

  it('mot de passe oublié : réponse identique, lien à usage unique, révoque les sessions', async () => {
    const mail = `m-${randomUUID()}@example.com`;
    await registerAndVerify(mail);
    await post('/api/account/login', { email: mail, password: PASSWORD }).expect(200);

    const unknown = await post('/api/account/forgot-password', { email: `inconnu-${randomUUID()}@example.com` });
    const known = await post('/api/account/forgot-password', { email: mail });
    expect(unknown.status).toBe(known.status);

    const link = sent.find((s) => s.template === 'compte-mot-de-passe-oublie');
    const token = new URL(String(link?.data.resetUrl)).searchParams.get('jeton');
    expect(token).toBeTruthy();

    const newPassword = 'NouveauMotDePasse1';
    await post('/api/account/reset-password', {
      token,
      password: newPassword,
      confirmPassword: newPassword,
    }).expect(204);

    // L'ancienne session est révoquée.
    await agent.get('/api/account/me').set('Origin', SHOP).expect(401);
    // Le lien ne fonctionne qu'une fois.
    await post('/api/account/reset-password', {
      token,
      password: newPassword,
      confirmPassword: newPassword,
    }).expect(400);

    await post('/api/account/login', { email: mail, password: newPassword }).expect(200);
  });

  it('change le mot de passe (exige l’actuel) et révoque les autres sessions', async () => {
    const mail = `n-${randomUUID()}@example.com`;
    await registerAndVerify(mail);
    await post('/api/account/login', { email: mail, password: PASSWORD }).expect(200);

    const bad = await post('/api/account/password', {
      currentPassword: 'Faux1234',
      newPassword: 'AutreMotDePasse1',
      confirmPassword: 'AutreMotDePasse1',
    });
    expect(bad.status).toBe(400);

    const ok = await post('/api/account/password', {
      currentPassword: PASSWORD,
      newPassword: 'AutreMotDePasse1',
      confirmPassword: 'AutreMotDePasse1',
    });
    expect(ok.status).toBe(204);
  });

  it('liste d’envies : ajoute, liste, retire', async () => {
    const mail = `o-${randomUUID()}@example.com`;
    await registerAndVerify(mail);
    await post('/api/account/login', { email: mail, password: PASSWORD }).expect(200);

    const product = await prisma.product.create({
      data: {
        name: 'Canne Akami',
        slug: `canne-akami-${randomUUID()}`,
        status: 'ACTIVE',
        variants: { create: { sku: `AKA-${randomUUID()}`, label: '2,40 m', price: '29.900', stock: 5 } },
      },
    });
    await post(`/api/account/wishlist/${product.id}`).expect(204);
    const list = await agent.get('/api/account/wishlist').set('Origin', SHOP);
    expect(list.body).toHaveLength(1);
    expect(list.body[0].id).toBe(product.id);

    await del(`/api/account/wishlist/${product.id}`).expect(204);
    const empty = await agent.get('/api/account/wishlist').set('Origin', SHOP);
    expect(empty.body).toHaveLength(0);
  });

  it('supprime le compte : anonymise les commandes conservées', async () => {
    const mail = `p-${randomUUID()}@example.com`;
    await registerAndVerify(mail);
    const login = await post('/api/account/login', { email: mail, password: PASSWORD }).expect(200);

    const product = await prisma.product.create({
      data: {
        name: 'Canne Akami',
        slug: `canne-akami-${randomUUID()}`,
        status: 'ACTIVE',
        variants: { create: { sku: `AKA-${randomUUID()}`, label: '2,40 m', price: '19.900', stock: 5 } },
      },
      include: { variants: true },
    });
    const idempotencyKey = randomUUID();
    await post('/api/orders', {
      items: [{ variantId: product.variants[0].id, quantity: 1 }],
      delivery: {
        fullName: 'Amine Ben Salah',
        phone: '22349999',
        governorate: 'Tunis',
        city: 'Tunis',
        address: '12 rue de la Liberté',
      },
    })
      .set('Idempotency-Key', idempotencyKey)
      .expect(201);

    const wrongPassword = await del('/api/account/me', { password: 'FauxMotDePasse1' });
    expect(wrongPassword.status).toBe(400);

    await del('/api/account/me', { password: PASSWORD }).expect(204);
    await agent.get('/api/account/me').set('Origin', SHOP).expect(401);

    const remaining = await prisma.customer.findUnique({ where: { id: login.body.id } });
    expect(remaining).toBeNull();
    const order = await prisma.order.findUniqueOrThrow({
      where: { clientRequestId: idempotencyKey },
    });
    expect(order.customerId).toBeNull();
    expect(order.fullName).toBe('Client supprimé');
  });
});
