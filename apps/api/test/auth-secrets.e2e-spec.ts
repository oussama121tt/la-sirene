import { NestFastifyApplication } from '@nestjs/platform-fastify';
import { Writable } from 'node:stream';
import { sha256 } from '../src/auth/crypto.js';
import { EmailService } from '../src/email/email.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import {
  createClient,
  createUser,
  PASSWORD,
  sessionToken,
} from './admin-helpers.js';
import { createTestApp } from './create-test-app.js';

describe('Secrets (e2e)', () => {
  let app: NestFastifyApplication;
  let output = '';
  const capture = (chunk: unknown) => {
    output += String(chunk);
    return true;
  };

  beforeAll(async () => {
    vi.spyOn(process.stdout, 'write').mockImplementation(capture);
    vi.spyOn(process.stderr, 'write').mockImplementation(capture);
    const logStream = new Writable({
      write(chunk, _encoding, callback) {
        capture(chunk);
        callback();
      },
    });
    app = await createTestApp({ logStream });
  });

  afterAll(async () => {
    await app.close();
    vi.restoreAllMocks();
  });

  it('ni le haché ni le jeton dans les réponses ou les logs', async () => {
    const prisma = app.get(PrismaService);
    const user = await createUser(prisma);
    const client = await createClient(app);

    const bad = await client.login(user.email, 'Mauvais2026');
    const login = await client.login(user.email);
    const token = sessionToken(login);
    const me = await client.get('/api/admin/auth/me');
    let code = '';
    vi.spyOn(app.get(EmailService), 'send').mockImplementationOnce(
      async (_template, _to, data) => {
        code = String((data as { code: string }).code);
        return { status: 'QUEUED', logId: 'x' };
      },
    );
    await client
      .post('/api/admin/auth/password/code')
      .send({ currentPassword: PASSWORD });
    const changed = await client.post('/api/admin/auth/password').send({
      currentPassword: PASSWORD,
      newPassword: 'Nouveau2026',
      confirmPassword: 'Nouveau2026',
      code,
    });
    const invalid = await client.post('/api/admin/auth/password').send({
      currentPassword: PASSWORD,
      newPassword: 'court',
      confirmPassword: 'court',
      code: '000000',
      extra: 1,
    });
    // Provoque une erreur 500 pendant une connexion.
    const failure = vi
      .spyOn(prisma.adminSession, 'create')
      .mockRejectedValueOnce(new Error('panne simulée'));
    const crashed = await client.login(user.email, 'Nouveau2026');
    failure.mockRestore();
    const logout = await client.post('/api/admin/auth/logout');

    expect(
      [bad, login, me, changed, invalid, crashed, logout].map((r) => r.status),
    ).toEqual([401, 200, 200, 204, 400, 500, 204]);

    const { passwordHash } = await prisma.adminUser.findUniqueOrThrow({
      where: { id: user.id },
    });
    const secrets = [
      token,
      sha256(token),
      passwordHash,
      '$argon2',
      PASSWORD,
      'Nouveau2026',
      'Mauvais2026',
    ];
    const bodies = [bad, login, me, changed, invalid, crashed, logout]
      .map((res) => res.text)
      .join('\n');
    // La capture n'est pas vide : les requêtes et l'erreur y sont bien.
    expect(output).toContain('/api/admin/auth/login');
    expect(output).toContain('panne simulée');
    for (const secret of secrets) {
      expect(bodies).not.toContain(secret);
      expect(output).not.toContain(secret);
    }

    await prisma.adminUser.delete({ where: { id: user.id } });
  });
});
