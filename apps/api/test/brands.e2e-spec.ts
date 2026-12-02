import { NestFastifyApplication } from '@nestjs/platform-fastify';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import sharp from 'sharp';
import request from 'supertest';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createClient, createUser } from './admin-helpers.js';
import { resetCatalog } from './catalog-reset.js';
import { adminClient } from './catalog-helpers.js';
import { createTestApp } from './create-test-app.js';

const URL_ = '/api/admin/brands';

describe('Marques (e2e)', () => {
  let app: NestFastifyApplication;
  let prisma: PrismaService;
  let admin: Awaited<ReturnType<typeof adminClient>>;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    admin = await adminClient(app);
  });

  beforeEach(async () => {
    await resetCatalog(prisma);
    await prisma.auditLog.deleteMany();
  });

  afterAll(async () => {
    await resetCatalog(prisma);
    await app.close();
  });

  const create = (body: object) => admin.send('post', URL_).send(body);
  const add = async (name: string, extra: object = {}) =>
    (await create({ name, ...extra }).expect(201)).body as {
      id: string;
      slug: string;
    };
  const list = async () => (await admin.get(URL_).expect(200)).body;
  const logo = () =>
    sharp({
      create: { width: 600, height: 300, channels: 4, background: '#144e76' },
    })
      .png()
      .toBuffer();
  const onDisk = (url: string) =>
    existsSync(resolve(process.env.UPLOAD_DIR!, url.replace('/media/', '')));

  it('crée, lit, modifie et supprime ; le slug ne change pas', async () => {
    const brand = await add('  Penn Fishing ');
    expect(brand).toMatchObject({
      name: 'Penn Fishing',
      slug: 'penn-fishing',
      isActive: true,
      logoUrl: null,
    });
    const updated = await admin
      .send('patch', `${URL_}/${brand.id}`)
      .send({ name: 'Penn', isActive: false })
      .expect(200);
    expect(updated.body).toMatchObject({
      name: 'Penn',
      slug: 'penn-fishing',
      isActive: false,
    });
    expect(await list()).toMatchObject([{ name: 'Penn', productCount: 0 }]);
    expect((await list())[0].publishedProductCount).toBe(0);
    await admin.send('delete', `${URL_}/${brand.id}`).expect(204);
    expect(await list()).toEqual([]);
    await admin.send('delete', `${URL_}/${brand.id}`).expect(404);
  });

  it('refuse un nom en double, sans casse ni accents', async () => {
    await add('Démo');
    const res = await create({ name: 'DEMO' }).expect(409);
    expect(res.body.errors.name).toBe('Une marque porte déjà ce nom.');
    await create({ name: 'A' }).expect(400);
    await create({ name: 'Autre', slug: 'demo' }).expect(409);
    await create({ name: 'Autre', logoKey: 'x' }).expect(400);
  });

  it('refuse (409) de supprimer une marque qui a des produits', async () => {
    const brand = await add('Akami test');
    await prisma.product.create({
      data: { slug: 'p', name: 'p', brandId: brand.id },
    });
    const res = await admin.send('delete', `${URL_}/${brand.id}`).expect(409);
    expect(res.body.message).toBe(
      'Impossible de supprimer « Akami test » : elle a 1 produit. Vous pouvez la désactiver pour la masquer de la boutique.',
    );
    expect((await list())[0].productCount).toBe(1);
  });

  it('compte les produits réellement publiés pour l’avertissement admin', async () => {
    const brand = await add('Marque visible');
    const family = await prisma.category.create({
      data: {
        name: 'Famille visible',
        slug: 'famille-visible',
        type: 'FAMILY',
      },
    });
    await prisma.product.create({
      data: {
        name: 'Produit publié',
        slug: 'produit-publie',
        brandId: brand.id,
        status: 'ACTIVE',
        categories: { create: { categoryId: family.id } },
        variants: {
          create: { sku: 'PUBLI-1', label: 'Unique', price: '10.000' },
        },
      },
    });
    await prisma.product.create({
      data: { name: 'Brouillon', slug: 'brouillon', brandId: brand.id },
    });

    expect(await list()).toMatchObject([
      { id: brand.id, productCount: 2, publishedProductCount: 1 },
    ]);
  });

  it('change l’ordre d’affichage, avec audit ; refuse une liste incomplète', async () => {
    const [a, b, c] = [await add('Akami'), await add('Sele'), await add('DTD')];
    const names = async () =>
      (await list()).map((brand: { name: string }) => brand.name);
    // Une nouvelle marque passe en dernier.
    expect(await names()).toEqual(['Akami', 'Sele', 'DTD']);
    await admin
      .send('patch', `${URL_}/reorder`)
      .send({ ids: [c.id, b.id, a.id] })
      .expect(204);
    expect(await names()).toEqual(['DTD', 'Sele', 'Akami']);
    expect(
      (await list()).map((brand: { position: number }) => brand.position),
    ).toEqual([0, 1, 2]);
    await admin
      .send('patch', `${URL_}/reorder`)
      .send({ ids: [a.id, b.id] })
      .expect(400);
    await admin
      .send('patch', `${URL_}/reorder`)
      .send({ ids: [a.id, a.id, b.id] })
      .expect(400);
    expect(await names()).toEqual(['DTD', 'Sele', 'Akami']);
    expect(
      await prisma.auditLog.findMany({ where: { action: 'BRAND_REORDERED' } }),
    ).toMatchObject([{ entity: 'Brand', after: { ids: [c.id, b.id, a.id] } }]);
    const user = await createUser(prisma, 'PREPARATION');
    const client = await createClient(app);
    await client.login(user.email).expect(200);
    await client.agent
      .patch(`${URL_}/reorder`)
      .set('Origin', 'http://localhost:3002')
      .set('X-CSRF-Token', client.csrfToken)
      .send({ ids: [a.id, b.id, c.id] })
      .expect(403);
  });

  it('ajoute, remplace et supprime le logo, fichiers compris', async () => {
    const brand = await add('Okuma');
    const url = `${URL_}/${brand.id}/logo`;
    const put = async () =>
      (
        await admin
          .send('put', url)
          .attach('file', await logo(), 'logo.png')
          .expect(200)
      ).body.logoUrl as Record<string, string>;

    const first = await put();
    expect(first['400']).toMatch(/^\/media\/brands\/.+-400\.webp$/);
    await request(app.getHttpServer()).get(first['400']).expect(200);
    const second = await put();
    expect(second['400']).not.toBe(first['400']);
    expect(onDisk(first['400'])).toBe(false);

    await admin
      .send('put', url)
      .attach('file', Buffer.from('non'), 'x.png')
      .expect(400);
    await admin.send('delete', url).expect(204);
    expect(onDisk(second['400'])).toBe(false);
    await admin.send('delete', url).expect(404);

    const third = await put();
    await admin.send('delete', `${URL_}/${brand.id}`).expect(204);
    expect(onDisk(third['400'])).toBe(false);
  });

  it('l’API publique ne montre que les actives, avec un cache', async () => {
    await add('Visible');
    await add('Cachée', { isActive: false });
    const res = await request(app.getHttpServer())
      .get('/api/brands')
      .expect(200);
    expect(res.headers['cache-control']).toBe(
      'public, max-age=60, stale-while-revalidate=300',
    );
    expect(res.body).toEqual([
      { name: 'Visible', slug: 'visible', logoUrl: null },
    ]);
  });

  it('écrit chaque opération dans AuditLog', async () => {
    const brand = await add('Mares');
    await admin
      .send('patch', `${URL_}/${brand.id}`)
      .send({ name: 'Mares Pro' });
    await admin
      .send('put', `${URL_}/${brand.id}/logo`)
      .attach('file', await logo(), 'l.png');
    await admin.send('delete', `${URL_}/${brand.id}/logo`);
    await admin.send('delete', `${URL_}/${brand.id}`);
    const logs = await prisma.auditLog.findMany({
      orderBy: { createdAt: 'asc' },
    });
    expect(logs.map((log) => log.action)).toEqual([
      'BRAND_CREATED',
      'BRAND_UPDATED',
      'BRAND_LOGO_SET',
      'BRAND_LOGO_REMOVED',
      'BRAND_DELETED',
    ]);
    expect(logs[1]).toMatchObject({
      actorId: admin.id,
      entity: 'Brand',
      before: { name: 'Mares' },
      after: { name: 'Mares Pro' },
    });
  });

  it('PREPARATION lit sans écrire ; CATALOG écrit ; sans CSRF : 403', async () => {
    for (const [role, status] of [
      ['PREPARATION', 403],
      ['CATALOG', 200],
    ] as const) {
      const user = await createUser(prisma, role);
      const client = await createClient(app);
      await client.login(user.email).expect(200);
      await client.get(URL_).expect(200);
      await client
        .post(URL_)
        .send({ name: `Marque ${role}` })
        .expect(status === 200 ? 201 : 403);
    }
    await admin.agent.post(URL_).send({ name: 'Sans jeton' }).expect(403);
    await request(app.getHttpServer()).get(URL_).expect(401);
  });
});
