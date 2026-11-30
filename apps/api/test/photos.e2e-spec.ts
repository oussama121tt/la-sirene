import { NestFastifyApplication } from '@nestjs/platform-fastify';
import { existsSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import sharp from 'sharp';
import request from 'supertest';
import { StorageService } from '../src/media/storage.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createClient, createUser } from './admin-helpers.js';
import { resetCatalog } from './catalog-reset.js';
import { createTestApp } from './create-test-app.js';

const ORIGIN = 'http://localhost:3002';
const CATEGORIES = '/api/admin/categories';

type Format = 'jpeg' | 'png' | 'webp';

function picture(format: Format = 'jpeg', width = 2000, height = 1000) {
  return sharp({
    create: { width, height, channels: 3, background: '#0d7b95' },
  })
    [format]()
    .toBuffer();
}

type Urls = { '400': string; '800': string; '1600': string };

describe('Photos (e2e)', () => {
  let app: NestFastifyApplication;
  let prisma: PrismaService;
  let admin: Awaited<ReturnType<typeof createClient>>;
  let adminId: string;
  let categoryId: string;
  let productId: string;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    await prisma.adminUser.deleteMany();
    const user = await createUser(prisma, 'ADMIN');
    adminId = user.id;
    admin = await createClient(app);
    await admin.login(user.email).expect(200);
  });

  beforeEach(async () => {
    await resetCatalog(prisma);
    await prisma.auditLog.deleteMany();
    const category = await prisma.category.create({
      data: { name: 'Cannes', slug: 'cannes', type: 'FAMILY' },
    });
    categoryId = category.id;
    productId = (await createProduct('produit')).id;
  });

  afterAll(async () => {
    await resetCatalog(prisma);
    await app.close();
  });

  function createProduct(slug: string) {
    return prisma.product.create({
      data: {
        slug,
        name: `Produit ${slug}`,
        brand: { create: { name: slug, slug } },
      },
    });
  }

  const send = (method: 'put' | 'patch' | 'delete' | 'post', url: string) =>
    admin.agent[method](url)
      .set('Origin', ORIGIN)
      .set('X-CSRF-Token', admin.csrfToken);

  const putCategory = (file: Buffer, name = 'photo.jpg', id = categoryId) =>
    send('put', `${CATEGORIES}/${id}/image`).attach('file', file, name);

  const imagesUrl = (id = productId) => `/api/admin/products/${id}/images`;

  async function addImages(count: number, id = productId) {
    const file = await picture('jpeg', 500, 400);
    let req = send('post', imagesUrl(id));
    for (let i = 0; i < count; i++) {
      req = req.attach('files', file, `p${i}.jpg`);
    }
    return req;
  }

  const media = (url: string) =>
    request(app.getHttpServer())
      .get(url)
      .buffer(true)
      .parse((res, done) => {
        const chunks: Buffer[] = [];
        res.on('data', (chunk) => chunks.push(chunk));
        res.on('end', () => done(null, Buffer.concat(chunks)));
      });

  const root = () => resolve(process.env.UPLOAD_DIR!);
  const onDisk = (url: string) =>
    existsSync(resolve(root(), url.replace('/media/', '')));
  const files = (folder: string) => {
    const path = resolve(root(), folder);
    return existsSync(path) ? readdirSync(path) : [];
  };

  it.each(['jpeg', 'png', 'webp'] as const)(
    'accepte un %s et produit trois formats WebP',
    async (format) => {
      const res = await putCategory(await picture(format)).expect(200);
      const urls = res.body.imageUrl as Urls;
      expect(Object.keys(urls)).toEqual(['400', '800', '1600']);

      for (const [width, url] of Object.entries(urls)) {
        expect(url).toMatch(
          /^\/media\/categories\/[0-9a-f-]{36}-(400|800|1600)\.webp$/,
        );
        const file = await media(url).expect(200);
        const metadata = await sharp(file.body as Buffer).metadata();
        expect(metadata.format).toBe('webp');
        expect(metadata.width).toBe(Number(width));
      }
    },
  );

  it('n’agrandit pas une petite image', async () => {
    const res = await putCategory(await picture('png', 300, 200)).expect(200);
    const file = await media(res.body.imageUrl['1600']).expect(200);
    expect((await sharp(file.body as Buffer).metadata()).width).toBe(300);
  });

  it('applique l’orientation et efface les métadonnées GPS', async () => {
    // 600 × 300, à tourner de 90° (orientation 6), avec position GPS.
    const photo = await sharp({
      create: { width: 600, height: 300, channels: 3, background: '#ffffff' },
    })
      .withExif({
        IFD0: { Make: 'TelephoneSecret' },
        IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '36/1 48/1 0/1' },
      })
      .jpeg()
      .toBuffer();
    const oriented = await sharp(photo)
      .withMetadata({ orientation: 6 })
      .jpeg()
      .toBuffer();
    // La photo de test contient bien ce qu'on veut voir disparaître.
    expect((await sharp(photo).metadata()).exif?.toString('latin1')).toContain(
      'TelephoneSecret',
    );

    for (const source of [photo, oriented]) {
      const res = await putCategory(source).expect(200);
      const file = await media(res.body.imageUrl['1600']).expect(200);
      const metadata = await sharp(file.body as Buffer).metadata();
      expect(metadata.exif).toBeUndefined();
      expect(metadata.xmp).toBeUndefined();
      expect((file.body as Buffer).toString('latin1')).not.toContain(
        'TelephoneSecret',
      );
      if (source === oriented) {
        expect([metadata.width, metadata.height]).toEqual([300, 600]);
      }
    }
  });

  it('refuse un fichier qui n’est pas une image, même nommé .jpg', async () => {
    for (const content of [
      Buffer.from('ceci est un texte'),
      // Bonne signature, contenu illisible.
      Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.alloc(50, 1)]),
      // Un autre format d'image, non accepté.
      Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>'),
    ]) {
      const res = await putCategory(content).expect(400);
      expect(res.body.errors.file).toBe(
        'Format non accepté : JPEG, PNG ou WebP',
      );
    }
    expect(files('categories')).toEqual(expect.any(Array));
    expect(
      (await prisma.category.findUniqueOrThrow({ where: { id: categoryId } }))
        .imageKey,
    ).toBeNull();
  });

  it('refuse plus de 10 Mo', async () => {
    const heavy = Buffer.alloc(10 * 1024 * 1024 + 1);
    heavy.set([0xff, 0xd8, 0xff]);
    const res = await putCategory(heavy).expect(413);
    expect(res.body.errors.file).toBe('Image trop lourde : 10 Mo au maximum');
  });

  it('refuse une image géante en pixels', async () => {
    const giant = await picture('png', 9000, 9000);
    // Petit fichier, 81 millions de pixels.
    expect(giant.length).toBeLessThan(10 * 1024 * 1024);
    const res = await putCategory(giant, 'geante.png').expect(400);
    expect(res.body.errors.file).toContain('Image trop grande');
  });

  it('n’utilise jamais le nom envoyé', async () => {
    const res = await putCategory(
      await picture(),
      '../../evil name.php.jpg',
    ).expect(200);
    expect(res.body.imageUrl['400']).not.toContain('evil');
  });

  it('remplace sous un nouveau nom et efface l’ancien', async () => {
    const first = (await putCategory(await picture()).expect(200)).body
      .imageUrl as Urls;
    const second = (await putCategory(await picture('png')).expect(200)).body
      .imageUrl as Urls;

    expect(second['400']).not.toBe(first['400']);
    expect(Object.values(first).some(onDisk)).toBe(false);
    expect(Object.values(second).every(onDisk)).toBe(true);
    await media(first['400']).expect(404);

    await send('delete', `${CATEGORIES}/${categoryId}/image`).expect(204);
    expect(Object.values(second).some(onDisk)).toBe(false);
    await send('delete', `${CATEGORIES}/${categoryId}/image`).expect(404);
    expect((await admin.get(CATEGORIES)).body[0].imageUrl).toBeNull();
  });

  it('réussit même si l’ancien fichier ne peut pas être effacé', async () => {
    await putCategory(await picture()).expect(200);
    const failure = vi
      .spyOn(app.get(StorageService), 'delete')
      .mockRejectedValue(new Error('disque en panne'));
    await putCategory(await picture()).expect(200);
    failure.mockRestore();
  });

  it('efface la photo avec la catégorie, et la montre à la boutique', async () => {
    const urls = (await putCategory(await picture()).expect(200)).body
      .imageUrl as Urls;
    const shop = await request(app.getHttpServer()).get('/api/categories');
    expect(shop.body[0].imageUrl).toEqual(
      Object.fromEntries(
        Object.entries(urls).map(([size, url]) => [
          size,
          `http://localhost:3001${url}`,
        ]),
      ),
    );

    await send('delete', `${CATEGORIES}/${categoryId}`).expect(204);
    expect(Object.values(urls).some(onDisk)).toBe(false);
  });

  it('sert /media avec les bons en-têtes, sans liste de dossier', async () => {
    const res = await putCategory(await picture()).expect(200);
    const url: string = res.body.imageUrl['400'];
    const file = await media(url).expect(200);

    expect(file.headers['content-type']).toBe('image/webp');
    expect(file.headers['cache-control']).toBe(
      'public, max-age=31536000, immutable',
    );
    expect(file.headers['x-content-type-options']).toBe('nosniff');
    expect(file.headers['cross-origin-resource-policy']).toBe('cross-origin');
    expect(file.headers['content-security-policy']).toContain(
      "default-src 'none'",
    );

    for (const path of [
      '/media/',
      '/media/categories/',
      '/media/categories',
      '/media/../.env',
      '/media/%2e%2e%2f%2e%2e%2fapps%2fapi%2f.env',
    ]) {
      const refused = await request(app.getHttpServer()).get(path);
      expect([403, 404]).toContain(refused.status);
      expect(refused.text).not.toContain('DATABASE_URL');
    }
  });

  describe('produits', () => {
    const list = async () => (await admin.get(imagesUrl()).expect(200)).body;

    it('ajoute plusieurs photos, la première est la principale', async () => {
      const res = await (await addImages(3)).body;
      expect(res).toHaveLength(3);
      expect(res.map((i: { position: number }) => i.position)).toEqual([
        0, 1, 2,
      ]);
      expect(res[0]).toMatchObject({
        alt: 'Produit produit',
        width: 500,
        height: 400,
      });
      expect(Object.values(res[0].urls as Urls).every(onDisk)).toBe(true);
    });

    it('refuse la 11e photo, sans laisser de fichiers', async () => {
      expect((await addImages(10)).status).toBe(201);
      const before = files('products').length;
      const res = await addImages(1);
      expect(res.status).toBe(400);
      expect(res.body.errors.file).toBe('10 photos au maximum par produit');
      expect(await prisma.productImage.count()).toBe(10);
      expect(files('products')).toHaveLength(before);
    });

    it('ne dépasse pas 10 avec des envois simultanés', async () => {
      await addImages(8);
      const statuses = await Promise.all(
        [1, 2, 3, 4].map(async () => (await addImages(1)).status),
      );
      expect(statuses.sort((a, b) => a - b)).toEqual([201, 201, 400, 400]);
      expect(await prisma.productImage.count()).toBe(10);
    });

    it('refuse tout l’envoi si un seul fichier est mauvais', async () => {
      const res = await send('post', imagesUrl())
        .attach('files', await picture('jpeg', 100, 100), 'bon.jpg')
        .attach('files', Buffer.from('non'), 'mauvais.jpg');
      expect(res.status).toBe(400);
      expect(await prisma.productImage.count()).toBe(0);
    });

    it('réordonne, modifie le texte et supprime', async () => {
      await addImages(3);
      const [a, b, c] = await list();

      await send('patch', `${imagesUrl()}/reorder`)
        .send({ ids: [c.id, a.id, b.id] })
        .expect(204);
      expect((await list()).map((i: { id: string }) => i.id)).toEqual([
        c.id,
        a.id,
        b.id,
      ]);
      await send('patch', `${imagesUrl()}/reorder`)
        .send({ ids: [a.id, b.id] })
        .expect(400);

      await send('patch', `${imagesUrl()}/${a.id}`)
        .send({ alt: '  Vue de face ' })
        .expect(200);
      await send('patch', `${imagesUrl()}/${a.id}`)
        .send({ alt: '' })
        .expect(400);

      await send('delete', `${imagesUrl()}/${c.id}`).expect(204);
      expect(Object.values(c.urls as Urls).some(onDisk)).toBe(false);
      // La suivante devient principale, positions continues.
      expect(await list()).toMatchObject([
        { id: a.id, alt: 'Vue de face', position: 0 },
        { id: b.id, position: 1 },
      ]);
    });

    it('refuse (404) la photo d’un autre produit', async () => {
      await addImages(1);
      const [image] = await list();
      const other = await createProduct('autre');
      const url = `${imagesUrl(other.id)}/${image.id}`;

      await send('patch', url).send({ alt: 'Volée' }).expect(404);
      await send('delete', url).expect(404);
      await send('patch', `${imagesUrl(other.id)}/reorder`)
        .send({ ids: [image.id] })
        .expect(400);
      expect(await list()).toMatchObject([{ id: image.id, alt: image.alt }]);
      await admin.get(imagesUrl('inconnu')).expect(404);
    });
  });

  it('écrit chaque opération dans AuditLog', async () => {
    await putCategory(await picture()).expect(200);
    await send('delete', `${CATEGORIES}/${categoryId}/image`).expect(204);
    await addImages(2);
    const [a, b] = (await admin.get(imagesUrl())).body;
    await send('patch', `${imagesUrl()}/reorder`)
      .send({ ids: [b.id, a.id] })
      .expect(204);
    await send('patch', `${imagesUrl()}/${a.id}`)
      .send({ alt: 'Texte' })
      .expect(200);
    await send('delete', `${imagesUrl()}/${a.id}`).expect(204);

    const logs = await prisma.auditLog.findMany({
      orderBy: { createdAt: 'asc' },
    });
    expect(logs.map((log) => [log.action, log.entity])).toEqual([
      ['CATEGORY_IMAGE_SET', 'Category'],
      ['CATEGORY_IMAGE_REMOVED', 'Category'],
      ['PRODUCT_IMAGES_ADDED', 'Product'],
      ['PRODUCT_IMAGES_REORDERED', 'Product'],
      ['PRODUCT_IMAGE_UPDATED', 'Product'],
      ['PRODUCT_IMAGE_DELETED', 'Product'],
    ]);
    expect(logs.every((log) => log.actorId === adminId)).toBe(true);
  });

  it('PREPARATION : 403 ; sans CSRF : 403 ; sans session : 401', async () => {
    const user = await createUser(prisma, 'PREPARATION');
    const preparation = await createClient(app);
    await preparation.login(user.email).expect(200);
    const file = await picture('jpeg', 100, 100);

    await preparation.agent
      .put(`${CATEGORIES}/${categoryId}/image`)
      .set('Origin', ORIGIN)
      .set('X-CSRF-Token', preparation.csrfToken)
      .attach('file', file, 'a.jpg')
      .expect(403);
    await preparation.post(imagesUrl()).expect(403);
    await preparation.get(imagesUrl()).expect(403);

    await admin.agent.post(imagesUrl()).set('Origin', ORIGIN).expect(403);
    await admin.agent
      .put(`${CATEGORIES}/${categoryId}/image`)
      .set('Origin', ORIGIN)
      .expect(403);
    await request(app.getHttpServer()).get(imagesUrl()).expect(401);
    expect(await prisma.productImage.count()).toBe(0);
  });
});
