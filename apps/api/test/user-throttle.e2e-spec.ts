import { NestFastifyApplication } from '@nestjs/platform-fastify';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createClient, createUser } from './admin-helpers.js';
import { createTestApp } from './create-test-app.js';

describe('Limite par utilisateur (e2e)', () => {
  let app: NestFastifyApplication;

  beforeAll(async () => {
    vi.stubEnv('USER_THROTTLE_LIMIT', '4');
    // La limite par IP des routes publiques, très basse, ne doit pas gêner
    // les routes d'un utilisateur connecté.
    vi.stubEnv('THROTTLE_LIMIT', '2');
    app = await createTestApp({ throttling: true });
  });

  afterAll(async () => {
    await app.close();
    vi.unstubAllEnvs();
  });

  const connect = async () => {
    const user = await createUser(app.get(PrismaService), 'ADMIN');
    const client = await createClient(app);
    await client.login(user.email).expect(200);
    return client;
  };

  it('compte par utilisateur, toutes routes confondues, pas par IP', async () => {
    const first = await connect();
    // Quatre requêtes sur des routes différentes : toutes passent.
    for (const url of [
      '/api/admin/auth/me',
      '/api/admin/products',
      '/api/admin/categories',
      '/api/admin/auth/me',
    ]) {
      await first.get(url).expect(200);
    }
    const refused = await first.get('/api/admin/brands').expect(429);
    expect(Number(refused.headers['retry-after'])).toBeGreaterThan(0);

    // Un collègue derrière la même adresse a son propre quota.
    const second = await connect();
    await second.get('/api/admin/auth/me').expect(200);
    await first.get('/api/admin/auth/me').expect(429);
  });

  it('garde la limite par IP sur les routes publiques', async () => {
    const client = await createClient(app);
    await client.get('/api/categories').expect(200);
    await client.get('/api/categories').expect(200);
    await client.get('/api/categories').expect(429);
  });
});
