import { NestFastifyApplication } from '@nestjs/platform-fastify';
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { demoPhoto } from '../prisma/demo-images.js';
import { assertLocalDevelopment } from '../prisma/demo-guard.js';
import { deleteDemoProducts, DEMO_PRODUCTS } from '../prisma/demo-products.js';
import { seedDemo } from '../prisma/demo-data.js';
import { seed } from '../prisma/seed-data.js';
import { ImagesService } from '../src/media/images.service.js';
import { StorageService } from '../src/media/storage.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { missingOf } from '../src/products/product-state.js';
import { resetCatalog } from './catalog-reset.js';
import { createTestApp } from './create-test-app.js';

const local = 'postgresql://u:p@127.0.0.1:5432/peche';

describe('db:demo-reset', () => {
  let app: NestFastifyApplication;
  let prisma: PrismaService;
  let storage: StorageService;
  let images: ImagesService;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    storage = app.get(StorageService);
    images = app.get(ImagesService);
    await resetCatalog(prisma);
    await seed(prisma);
    await seedDemo(prisma, storage);
  });

  afterAll(async () => {
    await resetCatalog(prisma);
    await app.close();
  });

  it.each([
    ['en production', { NODE_ENV: 'production', DATABASE_URL: local }],
    ['sans NODE_ENV', { DATABASE_URL: local }],
    [
      'sur une base distante',
      {
        NODE_ENV: 'development',
        DATABASE_URL: 'postgresql://u:p@db.example.com/peche',
      },
    ],
    [
      'si un paramètre remplace l’hôte',
      {
        NODE_ENV: 'development',
        DATABASE_URL: `${local}?host=db.example.com`,
      },
    ],
    ['sans base', { NODE_ENV: 'development' }],
  ])('refuse %s', (_, env) => {
    expect(() => assertLocalDevelopment(env)).toThrow('Refusé');
  });

  it('accepte une base locale en développement', () => {
    for (const host of ['localhost', '127.0.0.1', '[::1]']) {
      expect(() =>
        assertLocalDevelopment({
          NODE_ENV: 'development',
          DATABASE_URL: `postgresql://u:p@${host}:5432/peche`,
        }),
      ).not.toThrow();
    }
  });

  it('le script s’arrête en production, sans rien toucher', async () => {
    const before = await prisma.product.findMany({ select: { id: true } });
    const tsx = createRequire(import.meta.url).resolve('tsx/cli');
    const run = spawnSync(process.execPath, [tsx, 'prisma/demo-reset.ts'], {
      cwd: resolve(import.meta.dirname, '..'),
      env: { ...process.env, NODE_ENV: 'production' },
      encoding: 'utf8',
    });

    expect(run.status).not.toBe(0);
    expect(run.stderr).toContain('Refusé');
    expect(await prisma.product.findMany({ select: { id: true } })).toEqual(
      before,
    );
  });

  it('recrée les produits deux fois sans doublon ni fichier perdu', async () => {
    const real = await prisma.product.create({
      data: { name: 'Vrai produit', slug: 'vrai-produit' },
    });
    const oldKeys = (await prisma.productImage.findMany()).map(
      (image) => image.storageKey,
    );
    const counts = async () => ({
      products: await prisma.product.count(),
      variants: await prisma.productVariant.count(),
      movements: await prisma.stockMovement.count(),
      images: await prisma.productImage.count(),
    });
    const first = await counts();

    for (let run = 0; run < 2; run++) {
      const removed = await deleteDemoProducts(prisma, images);
      expect(removed).toHaveLength(DEMO_PRODUCTS.length);
      await seed(prisma);
      await seedDemo(prisma, storage);
      expect(await counts()).toEqual(first);
    }

    expect(await prisma.product.count({ where: { id: real.id } })).toBe(1);
    const onDisk = (key: string) =>
      existsSync(resolve(process.env.UPLOAD_DIR!, `${key}-400.webp`));
    expect(oldKeys.some(onDisk)).toBe(false);
    for (const image of await prisma.productImage.findMany()) {
      expect(onDisk(image.storageKey)).toBe(true);
    }
    await prisma.product.delete({ where: { id: real.id } });
  });

  it('donne une photo à chaque catégorie, sans changer celle qui existe', async () => {
    const categories = await prisma.category.findMany();
    expect(categories.every((category) => category.imageKey)).toBe(true);
    const before = categories.map((c) => c.imageKey).sort();
    await seedDemo(prisma, storage);
    expect(
      (await prisma.category.findMany()).map((c) => c.imageKey).sort(),
    ).toEqual(before);
  });

  it('calcule une photo de démonstration une seule fois', async () => {
    const first = await demoPhoto('#144e76', '#0d7b95');
    expect(await demoPhoto('#144e76', '#0d7b95')).toBe(first);
    expect(first.files.map((file) => file.width)).toEqual([400, 800, 1600]);
  });

  it('crée dix-neuf produits publiables et un brouillon incomplet', async () => {
    const products = await prisma.product.findMany({
      include: { variants: true },
    });
    const active = products.filter((product) => product.status === 'ACTIVE');
    expect(active.map((product) => product.slug).sort()).toEqual(
      DEMO_PRODUCTS.filter((product) => product.status === 'ACTIVE')
        .map((product) => product.slug)
        .sort(),
    );
    expect(active).toHaveLength(19);
    for (const product of active) {
      expect(await missingOf(prisma, product.id)).toEqual([]);
    }
    const draft = products.find((product) => product.status === 'DRAFT')!;
    expect(
      (await missingOf(prisma, draft.id)).map((entry) => entry.message),
    ).toContain('Ajoutez au moins une photo.');

    const variants = products.flatMap((product) => product.variants);
    // « DEMO-CAN-0001-1 » : format court derrière le repère.
    expect(
      variants.every((v) => /^DEMO-[A-Z]{3}-\d{4,}-\d+$/.test(v.sku)),
    ).toBe(true);
    // Quelques variantes à 1 ou 2 en stock.
    expect(variants.filter((v) => v.stock === 1)).toHaveLength(2);
    expect(variants.filter((v) => v.stock === 2)).toHaveLength(5);
    // Un prix d'achat partout, sauf une variante publiée.
    expect(
      active.flatMap((p) => p.variants).filter((v) => v.costPrice === null),
    ).toHaveLength(1);
    expect(variants.filter((v) => v.compareAtPrice !== null)).toHaveLength(2);
    expect(
      active.flatMap((p) => p.variants).filter((v) => v.stock === 0),
    ).toHaveLength(1);
    expect(active.map((p) => p.variants.length).sort((a, b) => a - b)).toEqual([
      1, 1, 1, 1, 1, 1, 1, 1, 2, 2, 2, 3, 3, 3, 3, 3, 4, 4, 4,
    ]);
  });
});
