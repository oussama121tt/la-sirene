import { NestFastifyApplication } from '@nestjs/platform-fastify';
import request from 'supertest';
import { createTestApp } from './create-test-app.js';

describe('Limitation de débit (e2e)', () => {
  let app: NestFastifyApplication;

  beforeAll(async () => {
    vi.stubEnv('THROTTLE_LIMIT', '3');
    app = await createTestApp({ throttling: true });
  });

  afterAll(async () => {
    await app.close();
    vi.unstubAllEnvs();
  });

  it('répond 429 à la requête de trop', async () => {
    const http = () => request(app.getHttpServer());
    for (let i = 0; i < 3; i++) {
      await http().get('/api/health').expect(200);
    }
    await http().get('/api/health').expect(429);
  });
});
