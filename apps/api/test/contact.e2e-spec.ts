// Formulaire de contact et anti-spam des formulaires publics.
import { NestFastifyApplication } from '@nestjs/platform-fastify';
import request from 'supertest';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { PurgeService, CONTACT_KEEP_MS } from '../src/jobs/purge.service.js';
import { createTestApp } from './create-test-app.js';

const ok = (extra: object = {}) => ({
  name: 'Karim Ben Salah',
  contact: '22 345 678',
  message: 'Bonjour, avez-vous des palmes de plongée en taille 43 ?',
  filledIn: 6000,
  ...extra,
});

describe('Formulaire de contact', () => {
  let app: NestFastifyApplication;
  let prisma: PrismaService;

  let agent: ReturnType<typeof request.agent>;
  let csrfToken: string;
  const SHOP = 'http://localhost:3000';

  const send = (path: string, body: object, ip = '10.0.0.1') =>
    agent
      .post(path)
      .set('Origin', SHOP)
      .set('X-CSRF-Token', csrfToken)
      .set('X-Forwarded-For', ip)
      .send(body);
  const post = (body: object, ip?: string) => send('/api/contact', body, ip);

  beforeAll(async () => {
    process.env.SPAM_MIN_FILL_MS = '3000';
    process.env.FORM_THROTTLE_LIMIT = '1000';
    app = await createTestApp({ trustProxy: 1 });
    prisma = app.get(PrismaService);
    agent = request.agent(app.getHttpServer());
    csrfToken = (await agent.get('/api/csrf').set('Origin', SHOP)).body
      .csrfToken;
  });
  beforeEach(async () => {
    await prisma.contactMessage.deleteMany();
    await prisma.emailLog.deleteMany({
      where: { template: 'message-contact' },
    });
    await prisma.shopSettings.deleteMany();
    await prisma.shopSettings.create({
      data: { id: 'shop', legalEmail: 'boutique@example.tn' },
    });
  });
  afterAll(async () => {
    delete process.env.SPAM_MIN_FILL_MS;
    delete process.env.FORM_THROTTLE_LIMIT;
    await prisma.contactMessage.deleteMany();
    await app.close();
  });

  it('enregistre le message (numéro normalisé, IP en empreinte seulement)', async () => {
    await post(ok()).expect(204);
    const rows = await prisma.contactMessage.findMany();
    expect(rows).toHaveLength(1);
    expect(rows[0].contact).toBe('+21622345678');
    expect(rows[0].ipHash).toMatch(/^[0-9a-f]{64}$/);
    expect(JSON.stringify(rows[0])).not.toContain('10.0.0.1');
  });

  it('refuse un robot : champ piège rempli, trop rapide ou délai absent', async () => {
    await post(ok({ website: 'http://spam.example' })).expect(400);
    await post(ok({ filledIn: 500 })).expect(400);
    const { filledIn: _omit, ...without } = ok();
    await post(without).expect(400);
    expect(await prisma.contactMessage.count()).toBe(0);
  });

  it('refuse les liens dans le message et dans le nom', async () => {
    await post(
      ok({ message: 'Voyez https://exemple.com/offre pour gagner' }),
    ).expect(400);
    await post(
      ok({ message: 'Visitez www.gagner-vite.tn tout de suite' }),
    ).expect(400);
    await post(ok({ name: 'promo-xyz.com' })).expect(400);
    expect(await prisma.contactMessage.count()).toBe(0);
  });

  it('valide les champs (liste blanche)', async () => {
    await post(ok({ contact: 'pas un contact' })).expect(400);
    await post(ok({ contact: '+33612345678' })).expect(400);
    await post(ok({ message: 'court' })).expect(400);
    await post(ok({ name: 'K' })).expect(400);
    await post(ok({ message: 'x'.repeat(2001) })).expect(400);
    await post(ok({ isAdmin: true })).expect(400);
    await post(ok({ contact: 'client@example.com' })).expect(204);
  });

  it('limite par adresse (3 par jour) et par IP (5 par heure)', async () => {
    for (let i = 0; i < 3; i += 1) await post(ok(), `10.0.1.${i}`).expect(204);
    await post(ok(), '10.0.1.9').expect(429);
    await prisma.contactMessage.deleteMany();
    for (let i = 0; i < 5; i += 1) {
      await post(ok({ contact: `2234567${i}` }), '10.0.2.2').expect(204);
    }
    await post(ok({ contact: '22111222' }), '10.0.2.2').expect(429);
  });

  it('la limite par IP est bien par visiteur : une autre IP passe', async () => {
    for (let i = 0; i < 5; i += 1) {
      await post(ok({ contact: `2234567${i}` }), '10.0.3.1').expect(204);
    }
    await post(ok({ contact: '22111222' }), '10.0.3.1').expect(429);
    await post(ok({ contact: '22111222' }), '10.0.3.2').expect(204);
  });

  it('sans adresse de réception, on ne dit pas « envoyé » (503) mais le message est gardé', async () => {
    await prisma.shopSettings.updateMany({
      data: { legalEmail: null, adminAlertEmail: null },
    });
    await post(ok()).expect(503);
    expect(await prisma.contactMessage.count()).toBe(1);
  });

  it('le message part à l’adresse de la boutique (journal d’e-mail, adresse masquée)', async () => {
    await prisma.emailLog.deleteMany({
      where: { template: 'message-contact' },
    });
    await post(ok()).expect(204);
    const logs = await prisma.emailLog.findMany({
      where: { template: 'message-contact' },
    });
    expect(logs).toHaveLength(1);
    expect(logs[0].toMasked).not.toBe('boutique@example.tn');
  });

  it('les messages de plus de 90 jours sont purgés', async () => {
    await post(ok()).expect(204);
    const purge = new PurgeService(prisma, undefined as never);
    expect(await purge.contactMessages(new Date())).toBe(0);
    expect(
      await purge.contactMessages(
        new Date(Date.now() + CONTACT_KEEP_MS + 60_000),
      ),
    ).toBe(1);
  });

  it('les autres formulaires publics ont la même protection', async () => {
    const alert = '/api/stock/variantes/inconnue/alerte-reappro';
    await send(alert, {
      email: 'a@example.com',
      website: 'x',
      filledIn: 9000,
    }).expect(400);
    await send(alert, { email: 'a@example.com', filledIn: 10 }).expect(400);
    const register = {
      fullName: 'Test Robot',
      email: 'robot@example.com',
      password: 'Un-mot-de-passe-solide-42',
      confirmPassword: 'Un-mot-de-passe-solide-42',
    };
    const account = '/api/account/register';
    await send(account, { ...register, website: 'x', filledIn: 9000 }).expect(
      400,
    );
    await send(account, { ...register, filledIn: 10 }).expect(400);
    await send('/api/orders', { website: 'x', filledIn: 9000, items: [] })
      .set('Idempotency-Key', '0b9f1c52-6a5e-4f6b-9a37-3f1f3f1f3f1f')
      .expect(400);
  });
});
