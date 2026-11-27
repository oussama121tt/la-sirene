import { NestFastifyApplication } from '@nestjs/platform-fastify';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createClient, createUser } from './admin-helpers.js';
import { createTestApp } from './create-test-app.js';

describe('Limite de débit des envois (e2e)', () => {
  let app: NestFastifyApplication;

  beforeAll(async () => {
    app = await createTestApp({ throttling: true });
  });

  afterAll(async () => {
    await app.close();
  });

  it('répond 429 au 21e envoi de la minute', async () => {
    const user = await createUser(app.get(PrismaService), 'ADMIN');
    const admin = await createClient(app);
    await admin.login(user.email).expect(200);

    // Sans fichier : refusé (400), mais compté.
    for (let i = 0; i < 20; i++) {
      await admin.post('/api/admin/products/inconnu/images').expect(400);
    }
    await admin.post('/api/admin/products/inconnu/images').expect(429);
  });
});
