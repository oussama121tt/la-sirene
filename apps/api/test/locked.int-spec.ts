// Pendant un gros import, le verrou du catalogue reste pris : les autres
// écritures reçoivent un refus clair, pas une erreur 500.
import { NestFastifyApplication } from '@nestjs/platform-fastify';
import pg from 'pg';
import { BUSY } from '../src/common/locked.js';
import { createClient, ORIGIN } from './admin-helpers.js';
import { resetCatalog } from './catalog-reset.js';
import { adminClient } from './catalog-helpers.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createTestApp } from './create-test-app.js';

describe('Verrou du catalogue occupé', () => {
  let app: NestFastifyApplication;
  let admin: Awaited<ReturnType<typeof createClient>>;
  let holder: pg.Client;

  beforeAll(async () => {
    app = await createTestApp();
    await resetCatalog(app.get(PrismaService));
    admin = await adminClient(app);
    holder = new pg.Client({ connectionString: process.env.DATABASE_URL });
    await holder.connect();
  });

  afterAll(async () => {
    await holder.end();
    await resetCatalog(app.get(PrismaService));
    await app.close();
  });

  const create = () =>
    admin.agent
      .post('/api/admin/categories')
      .set('Origin', ORIGIN)
      .set('X-CSRF-Token', admin.csrfToken)
      .send({ name: 'Pendant un import', type: 'FAMILY' });

  it('répond 409 avec un message, puis passe une fois le verrou libéré', async () => {
    await holder.query('BEGIN');
    await holder.query(`SELECT pg_advisory_xact_lock(hashtext('categories'))`);
    try {
      const res = await create().expect(409);
      expect(res.body.message).toBe(BUSY);
    } finally {
      await holder.query('ROLLBACK');
    }
    await create().expect(201);
  }, 20_000);
});
