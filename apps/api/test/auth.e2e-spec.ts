import { Controller, Get, Post } from '@nestjs/common';
import { NestFastifyApplication } from '@nestjs/platform-fastify';
import request from 'supertest';
import { sha256 } from '../src/auth/crypto.js';
import { Roles } from '../src/auth/decorators.js';
import { AuthEvents } from '../src/auth/auth-events.js';
import { EmailService } from '../src/email/email.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import {
  createClient,
  createUser,
  ORIGIN,
  PASSWORD,
  sessionToken,
} from './admin-helpers.js';
import { createTestApp } from './create-test-app.js';

// Routes qui n'existent que dans les tests.
@Controller('admin/test')
class AdminTestController {
  @Get('any')
  any() {
    return { ok: true };
  }

  @Roles('ADMIN')
  @Get('admins-only')
  adminsOnly() {
    return { ok: true };
  }

  @Post('write')
  write() {
    return { ok: true };
  }
}

const ME = '/api/admin/auth/me';
const LOGIN = '/api/admin/auth/login';
const PASSWORD_URL = '/api/admin/auth/password';
const PASSWORD_CODE_URL = '/api/admin/auth/password/code';
const FORGOT_URL = '/api/admin/auth/mot-de-passe-oublie';
const RESET_URL = '/api/admin/auth/reinitialiser-mot-de-passe';

describe('Authentification admin (e2e)', () => {
  let app: NestFastifyApplication;
  let prisma: PrismaService;
  let email: EmailService;
  const sent: { template: string; to: string; data: Record<string, unknown> }[] = [];

  beforeAll(async () => {
    app = await createTestApp({ controllers: [AdminTestController] });
    prisma = app.get(PrismaService);
    email = app.get(EmailService);
  });

  beforeEach(async () => {
    // Sans risque : uniquement la base de test (voir test-env.ts).
    await prisma.loginLog.deleteMany();
    await prisma.auditLog.deleteMany();
    await prisma.adminPasswordChangeCode.deleteMany();
    await prisma.adminPasswordResetToken.deleteMany();
    await prisma.adminUser.deleteMany();
    sent.length = 0;
    vi.spyOn(email, 'send').mockImplementation(async (template, to, data) => {
      sent.push({ template, to, data: data as Record<string, unknown> });
      return { status: 'QUEUED', logId: 'x' };
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  afterAll(async () => {
    await app.close();
  });

  /** Récupère le code le plus récent envoyé à cette adresse. */
  function lastCode(to: string): string {
    const match = sent.filter((entry) => entry.to === to).pop();
    const code = match?.data.code;
    if (typeof code !== 'string') {
      throw new Error(`Aucun code envoyé à ${to}`);
    }
    return code;
  }

  async function loggedIn(email: string) {
    const client = await createClient(app);
    await client.login(email).expect(200);
    return client;
  }

  it('connexion complète : login, session, /me', async () => {
    const user = await createUser(prisma);
    const profile = {
      id: user.id,
      name: user.name,
      email: user.email,
      role: 'ADMIN',
    };
    const client = await createClient(app);

    const login = await client.login(user.email.toUpperCase()).expect(200);
    expect(login.body).toEqual(profile);
    const cookie = String(login.headers['set-cookie']);
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('SameSite=Strict');
    expect(cookie).toContain('Path=/');

    const me = await client.get(ME).expect(200);
    expect(me.body).toEqual(profile);
    expect(me.headers['cache-control']).toBe('no-store');

    // En base : le SHA-256 du jeton, jamais le jeton.
    const session = await prisma.adminSession.findFirstOrThrow();
    expect(session.tokenHash).toBe(sha256(sessionToken(login)));
    const updated = await prisma.adminUser.findUniqueOrThrow({
      where: { id: user.id },
    });
    expect(updated.lastLoginAt).not.toBeNull();
    expect(updated.passwordHash).toMatch(
      /^\$argon2id\$v=19\$m=19456,t=2,p=1\$/,
    );
    expect(await prisma.loginLog.findMany()).toMatchObject([
      { email: user.email, success: true, reason: 'OK', adminUserId: user.id },
    ]);
  });

  it('même message pour un mauvais mot de passe et un e-mail inconnu', async () => {
    const user = await createUser(prisma);
    const client = await createClient(app);

    const wrong = await client.login(user.email, 'Mauvais2026').expect(401);
    const unknown = await client.login('inconnu@example.com').expect(401);

    expect(wrong.body).toEqual(unknown.body);
    expect(wrong.body.message).toBe('Identifiants invalides');
    const logs = await prisma.loginLog.findMany({
      orderBy: { createdAt: 'asc' },
    });
    expect(logs.map((log) => [log.success, log.reason])).toEqual([
      [false, 'BAD_PASSWORD'],
      [false, 'UNKNOWN_EMAIL'],
    ]);
    expect(JSON.stringify(logs)).not.toContain('Mauvais2026');
  });

  it('bloque après 5 échecs, puis débloque après 15 minutes', async () => {
    const user = await createUser(prisma);
    const client = await createClient(app);
    for (let i = 0; i < 5; i++) {
      await client.login(user.email, 'Mauvais2026').expect(401);
    }

    const blocked = await client.login(user.email).expect(401);
    expect(blocked.body.message).toBe('Identifiants invalides');
    expect(
      await prisma.auditLog.count({ where: { action: 'ACCOUNT_LOCKED' } }),
    ).toBe(1);

    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(Date.now() + 14 * 60_000);
    await client.login(user.email).expect(401);
    vi.setSystemTime(Date.now() + 2 * 60_000);
    await client.login(user.email).expect(200);
  });

  it('remet le compteur à zéro après une connexion réussie', async () => {
    const user = await createUser(prisma);
    const client = await createClient(app);
    for (let round = 0; round < 2; round++) {
      for (let i = 0; i < 4; i++) {
        await client.login(user.email, 'Mauvais2026').expect(401);
      }
      await client.login(user.email).expect(200);
    }
  });

  it('ne laisse pas des requêtes simultanées dépasser 5 essais', async () => {
    const user = await createUser(prisma);
    const client = await createClient(app);

    await Promise.all(
      Array.from({ length: 20 }, () =>
        client.login(user.email, 'Mauvais2026').expect(401),
      ),
    );

    const logs = await prisma.loginLog.findMany();
    const tried = logs.filter((log) => log.reason === 'BAD_PASSWORD');
    expect(tried.length).toBeLessThanOrEqual(5);
  });

  it('refuse un compte désactivé et ferme ses sessions', async () => {
    const user = await createUser(prisma);
    const client = await loggedIn(user.email);
    await prisma.adminUser.update({
      where: { id: user.id },
      data: { isActive: false },
    });

    await client.get(ME).expect(401);
    await client.login(user.email).expect(401);
  });

  it('répond 401 sans session, ou avec un jeton inventé', async () => {
    await request(app.getHttpServer()).get(ME).expect(401);
    await request(app.getHttpServer()).get('/api/admin/test/any').expect(401);
    await request(app.getHttpServer())
      .get(ME)
      .set('Cookie', 'admin_session=invente')
      .expect(401);
  });

  it('répond 403 si le rôle n’est pas autorisé', async () => {
    const employee = await loggedIn(
      (await createUser(prisma, 'EMPLOYE')).email,
    );
    await employee.get('/api/admin/test/any').expect(200);
    await employee.get('/api/admin/test/admins-only').expect(403);

    const admin = await loggedIn((await createUser(prisma)).email);
    await admin.get('/api/admin/test/admins-only').expect(200);
  });

  it('répond 401 après 30 minutes d’inactivité', async () => {
    const client = await loggedIn((await createUser(prisma)).email);

    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(Date.now() + 29 * 60_000);
    await client.get(ME).expect(200);
    vi.setSystemTime(Date.now() + 31 * 60_000);
    await client.get(ME).expect(401);
  });

  it('répond 401 après 8 heures, même sans inactivité', async () => {
    const client = await loggedIn((await createUser(prisma)).email);
    await prisma.adminSession.updateMany({
      data: { expiresAt: new Date(Date.now() - 1000) },
    });
    await client.get(ME).expect(401);
  });

  it('logout : la session ne marche plus', async () => {
    const user = await createUser(prisma);
    const client = await createClient(app);
    const token = sessionToken(await client.login(user.email).expect(200));

    await client.post('/api/admin/auth/logout').expect(204);

    // Même en rejouant l'ancien cookie.
    await request(app.getHttpServer())
      .get(ME)
      .set('Cookie', `admin_session=${token}`)
      .expect(401);
  });

  it('logout-all : toutes les sessions tombent, et c’est audité', async () => {
    const user = await createUser(prisma);
    const first = await loggedIn(user.email);
    const second = await loggedIn(user.email);

    await first.post('/api/admin/auth/logout-all').expect(204);

    await first.get(ME).expect(401);
    await second.get(ME).expect(401);
    expect(await prisma.auditLog.findMany()).toMatchObject([
      { action: 'LOGOUT_ALL', actorId: user.id },
    ]);
  });

  it('changement de mot de passe : les autres sessions tombent', async () => {
    const user = await createUser(prisma);
    const current = await loggedIn(user.email);
    const other = await loggedIn(user.email);

    await current.post(PASSWORD_CODE_URL).send({ currentPassword: PASSWORD }).expect(204);
    await current
      .post(PASSWORD_URL)
      .send({
        currentPassword: PASSWORD,
        newPassword: 'Nouveau2026',
        confirmPassword: 'Nouveau2026',
        code: lastCode(user.email),
      })
      .expect(204);

    await current.get(ME).expect(200);
    await other.get(ME).expect(401);
    await other.login(user.email).expect(401);
    await other.login(user.email, 'Nouveau2026').expect(200);
    const audit = await prisma.auditLog.findMany();
    expect(audit).toMatchObject([{ action: 'PASSWORD_CHANGED' }]);
    expect(JSON.stringify(audit)).not.toContain('Nouveau2026');
  });

  it.each([
    ['abcdefgh', 'au moins une lettre majuscule, au moins un chiffre'],
    ['Abcdefgh', 'au moins un chiffre'],
    ['Abc1', 'au moins 8 caractères'],
  ])('refuse le nouveau mot de passe « %s »', async (newPassword, rule) => {
    const user = await createUser(prisma);
    const client = await loggedIn(user.email);
    await client.post(PASSWORD_CODE_URL).send({ currentPassword: PASSWORD }).expect(204);
    const res = await client
      .post(PASSWORD_URL)
      .send({
        currentPassword: PASSWORD,
        newPassword,
        confirmPassword: newPassword,
        code: lastCode(user.email),
      })
      .expect(400);
    expect(res.body.message).toBe(`Le mot de passe doit contenir ${rule}.`);
  });

  it('refuse deux mots de passe différents, sans rien changer', async () => {
    const user = await createUser(prisma);
    const client = await loggedIn(user.email);
    const other = await loggedIn(user.email);
    await client.post(PASSWORD_CODE_URL).send({ currentPassword: PASSWORD }).expect(204);
    const code = lastCode(user.email);
    const res = await client
      .post(PASSWORD_URL)
      .send({
        currentPassword: PASSWORD,
        newPassword: 'Nouveau2026',
        confirmPassword: 'Nouveau2027',
        code,
      })
      .expect(400);
    expect(res.body.message).toBe(
      'Les deux mots de passe ne correspondent pas.',
    );
    await client
      .post(PASSWORD_URL)
      .send({ currentPassword: PASSWORD, newPassword: 'Nouveau2026', code })
      .expect(400);
    await other.get(ME).expect(200);
    await other.login(user.email).expect(200);
    expect(await prisma.auditLog.count()).toBe(0);
  });

  it('exige un mot de passe différent de l’actuel', async () => {
    const user = await createUser(prisma);
    const client = await loggedIn(user.email);
    await client.post(PASSWORD_CODE_URL).send({ currentPassword: PASSWORD }).expect(204);
    const code = lastCode(user.email);
    const res = await client
      .post(PASSWORD_URL)
      .send({
        currentPassword: PASSWORD,
        newPassword: PASSWORD,
        confirmPassword: PASSWORD,
        code,
      })
      .expect(400);
    expect(res.body.message).toBe(
      'Le nouveau mot de passe doit être différent de l’actuel.',
    );
    // Un mauvais mot de passe actuel ne révèle rien de plus.
    const wrong = await client
      .post(PASSWORD_URL)
      .send({
        currentPassword: 'Mauvais2026',
        newPassword: 'Mauvais2026',
        confirmPassword: 'Mauvais2026',
        code,
      })
      .expect(400);
    expect(wrong.body.message).toBe('Mot de passe actuel incorrect');
  });

  it('exige un code valide, reçu par e-mail', async () => {
    const user = await createUser(prisma);
    const client = await loggedIn(user.email);
    // Sans l'avoir demandé.
    await client
      .post(PASSWORD_URL)
      .send({
        currentPassword: PASSWORD,
        newPassword: 'Nouveau2026',
        confirmPassword: 'Nouveau2026',
        code: '000000',
      })
      .expect(400);

    await client.post(PASSWORD_CODE_URL).send({ currentPassword: PASSWORD }).expect(204);
    const code = lastCode(user.email);
    const wrongDigit = code === '000000' ? '111111' : '000000';
    const wrong = await client
      .post(PASSWORD_URL)
      .send({
        currentPassword: PASSWORD,
        newPassword: 'Nouveau2026',
        confirmPassword: 'Nouveau2026',
        code: wrongDigit,
      })
      .expect(400);
    expect(wrong.body.message).toBe('Code invalide ou expiré.');

    await client
      .post(PASSWORD_URL)
      .send({
        currentPassword: PASSWORD,
        newPassword: 'Nouveau2026',
        confirmPassword: 'Nouveau2026',
        code,
      })
      .expect(204);
  });

  it('prévient les abonnés une fois le mot de passe changé, et envoie l’e-mail de confirmation', async () => {
    const user = await createUser(prisma);
    const client = await loggedIn(user.email);
    await loggedIn(user.email);
    const events: { userId: string; revokedSessions: number }[] = [];
    app.get(AuthEvents).onPasswordChanged((event) => {
      events.push(event);
    });
    app.get(AuthEvents).onPasswordChanged(() => {
      throw new Error('abonné défaillant');
    });
    await client.post(PASSWORD_CODE_URL).send({ currentPassword: PASSWORD }).expect(204);
    await client
      .post(PASSWORD_URL)
      .send({
        currentPassword: PASSWORD,
        newPassword: 'Nouveau2026',
        confirmPassword: 'Nouveau2026',
        code: lastCode(user.email),
      })
      .expect(204);
    expect(events).toEqual([
      expect.objectContaining({ userId: user.id, revokedSessions: 1 }),
    ]);
    expect(sent).toContainEqual(
      expect.objectContaining({
        template: 'admin-mot-de-passe-change',
        to: user.email,
      }),
    );
  });

  it('bloque aussi les essais répétés sur le mot de passe actuel', async () => {
    const client = await loggedIn((await createUser(prisma)).email);
    const attempt = (currentPassword: string) =>
      client.post(PASSWORD_URL).send({
        currentPassword,
        newPassword: 'Nouveau2026',
        confirmPassword: 'Nouveau2026',
        code: '000000',
      });

    for (let i = 0; i < 5; i++) {
      await attempt('Mauvais2026').expect(400);
    }
    await attempt(PASSWORD).expect(400);
  });

  it('mot de passe oublié : même réponse, adresse connue ou non, lien à usage unique', async () => {
    const user = await createUser(prisma);
    const anon = await createClient(app);
    await anon.post(FORGOT_URL).send({ email: user.email }).expect(204);
    await anon.post(FORGOT_URL).send({ email: 'inconnu@example.com' }).expect(204);

    const link = sent.find(
      (entry) =>
        entry.template === 'admin-mot-de-passe-oublie' && entry.to === user.email,
    );
    const resetUrl = String(link?.data.resetUrl);
    const token = new URL(resetUrl).searchParams.get('jeton');
    expect(token).not.toBeNull();

    const other = await loggedIn(user.email);
    await anon
      .post(RESET_URL)
      .send({ token, password: 'Nouveau2026', confirmPassword: 'Nouveau2026' })
      .expect(204);

    await other.get(ME).expect(401);
    const client = await createClient(app);
    await client.login(user.email).expect(401);
    await client.login(user.email, 'Nouveau2026').expect(200);

    // À usage unique.
    await anon
      .post(RESET_URL)
      .send({ token, password: 'Encore2026', confirmPassword: 'Encore2026' })
      .expect(400);

    expect(sent).toContainEqual(
      expect.objectContaining({
        template: 'admin-mot-de-passe-change',
        to: user.email,
      }),
    );
  });

  it('mot de passe oublié : lien expiré refusé', async () => {
    const user = await createUser(prisma);
    const anon = await createClient(app);
    await anon.post(FORGOT_URL).send({ email: user.email }).expect(204);
    await prisma.adminPasswordResetToken.updateMany({
      data: { expiresAt: new Date(Date.now() - 1000) },
    });
    const link = sent.find((entry) => entry.template === 'admin-mot-de-passe-oublie');
    const token = new URL(String(link?.data.resetUrl)).searchParams.get('jeton');

    await anon
      .post(RESET_URL)
      .send({ token, password: 'Nouveau2026', confirmPassword: 'Nouveau2026' })
      .expect(400);
  });

  describe('origines séparées', () => {
    const SHOP = 'http://localhost:3000';

    it('refuse la connexion depuis l’origine de la boutique (403)', async () => {
      const client = await createClient(app);
      const res = await client
        .login('a@example.com')
        .set('Origin', SHOP)
        .expect(403);
      expect(res.headers['access-control-allow-origin']).toBeUndefined();
    });

    it.each([LOGIN, '/api/%61dmin/auth/login'])(
      'préflight %s : accepté pour l’admin, pas pour la boutique',
      async (url) => {
        const preflight = (origin: string) =>
          request(app.getHttpServer())
            .options(url)
            .set('Origin', origin)
            .set('Access-Control-Request-Method', 'POST');

        const shop = await preflight(SHOP);
        expect(shop.headers['access-control-allow-origin']).toBeUndefined();
        const admin = await preflight(ORIGIN);
        expect(admin.headers['access-control-allow-origin']).toBe(ORIGIN);
      },
    );

    it('n’ouvre pas les routes publiques à l’origine de l’admin', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/health')
        .set('Origin', ORIGIN);
      expect(res.headers['access-control-allow-origin']).toBeUndefined();
    });
  });

  describe('CSRF', () => {
    const body = { email: 'a@example.com', password: PASSWORD };

    it('refuse un POST sans jeton', async () => {
      await request(app.getHttpServer())
        .post(LOGIN)
        .set('Origin', ORIGIN)
        .send(body)
        .expect(403);
    });

    it('refuse un jeton différent du cookie', async () => {
      const client = await createClient(app);
      await client.agent
        .post(LOGIN)
        .set('Origin', ORIGIN)
        .set('X-CSRF-Token', 'autre')
        .send(body)
        .expect(403);
    });

    it('refuse une Origin étrangère ou absente', async () => {
      const client = await createClient(app);
      await client
        .post(LOGIN)
        .set('Origin', 'https://pirate.example')
        .send(body)
        .expect(403);
      await client.agent
        .post(LOGIN)
        .set('X-CSRF-Token', client.csrfToken)
        .send(body)
        .expect(403);
    });

    it('protège aussi les routes connectées', async () => {
      const client = await loggedIn((await createUser(prisma)).email);
      await client.agent.post('/api/admin/test/write').expect(403);
      await client.post('/api/admin/test/write').expect(201);
    });
  });
});
