import { NestFastifyApplication } from '@nestjs/platform-fastify';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import sharp from 'sharp';
import request from 'supertest';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createClient, createUser } from './admin-helpers.js';
import { createTestApp } from './create-test-app.js';
import { assertPublicShape } from './public-shape.js';

const ORIGIN = 'http://localhost:3002';
const HERO = '/api/admin/settings/hero';

type Urls = { '400': string; '800': string; '1600': string };

const panorama = () =>
  sharp({
    create: { width: 2400, height: 800, channels: 3, background: '#144e76' },
  })
    .jpeg()
    .toBuffer();

describe('Photos de la bannière (e2e)', () => {
  let app: NestFastifyApplication;
  let prisma: PrismaService;
  let admin: Awaited<ReturnType<typeof createClient>>;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    await prisma.adminUser.deleteMany();
    admin = await createClient(app);
    await admin.login((await createUser(prisma, 'ADMIN')).email).expect(200);
  });

  beforeEach(async () => {
    await prisma.heroImage.deleteMany();
    await prisma.auditLog.deleteMany();
  });

  afterAll(async () => {
    await prisma.heroImage.deleteMany();
    await app.close();
  });

  const send = (method: 'put' | 'delete', url: string) =>
    admin.agent[method](url)
      .set('Origin', ORIGIN)
      .set('X-CSRF-Token', admin.csrfToken);

  // Préparée une fois : un envoi supertest se déclenche dès qu'on l'attend.
  let file: Buffer;
  beforeAll(async () => {
    file = await panorama();
  });

  const put = (slot: string) =>
    send('put', `${HERO}/${slot}`).attach('file', file, 'a.jpg');

  const onDisk = (url: string) =>
    existsSync(
      resolve(process.env.UPLOAD_DIR!, url.replace(/^.*\/media\//, '')),
    );

  const home = async () =>
    (await request(app.getHttpServer()).get('/api/home').expect(200)).body as {
      hero: Urls[];
    };

  it('ajoute une photo à un emplacement et la montre à la boutique', async () => {
    const urls = (await put('2').expect(200)).body.imageUrl as Urls;
    expect(urls['1600']).toMatch(/^\/media\/hero\/[0-9a-f-]{36}-1600\.webp$/);
    await request(app.getHttpServer()).get(urls['1600']).expect(200);

    const slots = (await admin.agent.get(HERO).expect(200)).body;
    expect(slots).toEqual([
      { slot: 1, imageUrl: null },
      { slot: 2, imageUrl: urls },
      { slot: 3, imageUrl: null },
    ]);

    const body = await home();
    assertPublicShape(body, 'home');
    expect(body.hero).toHaveLength(1);
    expect(body.hero[0]['800']).toMatch(/\/media\/hero\/.+-800\.webp$/);
  });

  it('garde l’ordre des emplacements, sans trou', async () => {
    await put('3').expect(200);
    const first = (await put('1').expect(200)).body.imageUrl as Urls;
    const { hero } = await home();
    expect(hero).toHaveLength(2);
    expect(hero[0]['400'].endsWith(first['400'])).toBe(true);
  });

  it('remplace sous un nouveau nom et efface l’ancien fichier', async () => {
    const before = (await put('1').expect(200)).body.imageUrl as Urls;
    const after = (await put('1').expect(200)).body.imageUrl as Urls;
    expect(after['400']).not.toBe(before['400']);
    expect(onDisk(before['400'])).toBe(false);
    expect(onDisk(after['400'])).toBe(true);
    expect(await prisma.heroImage.count()).toBe(1);
  });

  it('supprime une photo ; un emplacement vide répond 404', async () => {
    const urls = (await put('1').expect(200)).body.imageUrl as Urls;
    await send('delete', `${HERO}/2`).expect(404);
    await send('delete', `${HERO}/1`).expect(204);
    expect(onDisk(urls['400'])).toBe(false);
    expect((await home()).hero).toEqual([]);
  });

  it.each(['0', '4', '1.5', 'abc', '01'])(
    'refuse l’emplacement « %s » sans rien enregistrer',
    async (slot) => {
      await put(slot).expect(400);
      expect(await prisma.heroImage.count()).toBe(0);
    },
  );

  it('refuse un fichier qui n’est pas une image', async () => {
    await send('put', `${HERO}/1`)
      .attach('file', Buffer.from('pas une image'), 'photo.jpg')
      .expect(400);
    expect(await prisma.heroImage.count()).toBe(0);
  });

  it('écrit chaque opération dans AuditLog', async () => {
    await put('1').expect(200);
    await send('delete', `${HERO}/1`).expect(204);
    const logs = await prisma.auditLog.findMany({
      where: { entity: 'HeroImage' },
      orderBy: { createdAt: 'asc' },
    });
    expect(logs.map((log) => [log.action, log.entityId])).toEqual([
      ['HERO_IMAGE_SET', '1'],
      ['HERO_IMAGE_REMOVED', '1'],
    ]);
  });

  it('seul ADMIN : EMPLOYE 403, sans CSRF 403, sans session 401', async () => {
    const employee = await createClient(app);
    await employee
      .login((await createUser(prisma, 'EMPLOYE')).email)
      .expect(200);
    await employee.agent.get(HERO).expect(403);
    await employee.agent
      .put(`${HERO}/1`)
      .set('Origin', ORIGIN)
      .set('X-CSRF-Token', employee.csrfToken)
      .attach('file', file, 'a.jpg')
      .expect(403);

    await admin.agent
      .put(`${HERO}/1`)
      .set('Origin', ORIGIN)
      .attach('file', file, 'a.jpg')
      .expect(403);
    await request(app.getHttpServer()).get(HERO).expect(401);
    expect(await prisma.heroImage.count()).toBe(0);
  });
});
