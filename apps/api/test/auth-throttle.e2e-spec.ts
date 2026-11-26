import { NestFastifyApplication } from '@nestjs/platform-fastify';
import { createClient } from './admin-helpers.js';
import { createTestApp } from './create-test-app.js';

describe('Limite de débit sur la connexion (e2e)', () => {
  let app: NestFastifyApplication;

  beforeAll(async () => {
    app = await createTestApp({ throttling: true });
  });

  afterAll(async () => {
    await app.close();
  });

  it('/login : la 6e requête dans la minute reçoit 429', async () => {
    const client = await createClient(app);
    for (let i = 0; i < 5; i++) {
      await client.login('inconnu@example.com').expect(401);
    }
    await client.login('inconnu@example.com').expect(429);
  });

  it('/csrf : la 6e requête dans la minute reçoit 429', async () => {
    // Une requête déjà faite par createClient ci-dessus.
    const statuses: number[] = [];
    const server = app.getHttpServer();
    const { default: request } = await import('supertest');
    for (let i = 0; i < 5; i++) {
      statuses.push((await request(server).get('/api/admin/auth/csrf')).status);
    }
    expect(statuses).toEqual([200, 200, 200, 200, 429]);
  });
});
