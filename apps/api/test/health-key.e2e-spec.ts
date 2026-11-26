import { NestFastifyApplication } from '@nestjs/platform-fastify';
import request from 'supertest';
import { createTestApp } from './create-test-app.js';

describe('Santé : clé Meilisearch (e2e)', () => {
  let app: NestFastifyApplication;

  beforeAll(async () => {
    vi.stubEnv('MEILI_API_KEY', 'cle-refusee-0123456789');
    app = await createTestApp();
  });

  afterAll(async () => {
    await app.close();
    vi.unstubAllEnvs();
  });

  it('répond 503 pour search quand la clé est refusée', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/health')
      .expect(503);
    expect(res.body).toEqual({ status: 'error', db: 'ok', search: 'error' });
  });
});
