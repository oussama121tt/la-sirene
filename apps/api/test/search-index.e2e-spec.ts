// Mise à jour de l'index : boîte d'envoi, panne de Meilisearch, reconstruction.
// Un relais TCP placé devant Meilisearch permet de le « couper ».
import { NestFastifyApplication } from '@nestjs/platform-fastify';
import { Meilisearch } from 'meilisearch';
import net from 'node:net';
import request from 'supertest';
import { PrismaService } from '../src/prisma/prisma.service.js';
import type { SearchIndexService } from '../src/search/search-index.service.js';
import { resetCatalog } from './catalog-reset.js';
import { adminClient } from './catalog-helpers.js';
import { createTestApp } from './create-test-app.js';
import { createProduct, seedSearchCatalog } from './search-fixture.js';

const target = new URL(process.env.MEILI_HOST!);
const sockets = new Set<net.Socket>();
let down = false;

const relay = net.createServer((client) => {
  if (down) {
    client.destroy();
    return;
  }
  const upstream = net.connect(Number(target.port), target.hostname);
  for (const socket of [client, upstream]) {
    sockets.add(socket);
    socket.on('error', () => socket.destroy());
    socket.on('close', () => {
      client.destroy();
      upstream.destroy();
      sockets.delete(socket);
    });
  }
  client.pipe(upstream).pipe(client);
});

function cut() {
  down = true;
  for (const socket of sockets) socket.destroy();
}

describe('Index de recherche', () => {
  let app: NestFastifyApplication;
  let prisma: PrismaService;
  let indexer: SearchIndexService;
  let admin: Awaited<ReturnType<typeof adminClient>>;
  const meili = new Meilisearch({
    host: target.href,
    apiKey: process.env.MEILI_API_KEY,
  });
  const previousHost = process.env.MEILI_HOST!;

  beforeAll(async () => {
    await new Promise<void>((done) => relay.listen(0, '127.0.0.1', done));
    const { port } = relay.address() as net.AddressInfo;
    process.env.MEILI_HOST = `http://127.0.0.1:${port}`;
    app = await createTestApp();
    prisma = app.get(PrismaService);
    const { SearchIndexService } =
      await import('../src/search/search-index.service.js');
    indexer = app.get(SearchIndexService);
    admin = await adminClient(app);
  });

  beforeEach(async () => {
    down = false;
    await seedSearchCatalog(prisma);
    await indexer.reindex();
  });

  afterAll(async () => {
    process.env.MEILI_HOST = previousHost;
    await resetCatalog(prisma);
    await prisma.searchOutbox.deleteMany();
    await app.close();
    cut();
    relay.close();
  });

  const search = (query: Record<string, string> = {}) =>
    request(app.getHttpServer()).get('/api/search').query(query);

  async function cards() {
    const response = await search({ limit: '48' }).expect(200);
    return new Map<
      string,
      { brand: string | null; stockStatus: string; price: string }
    >(
      response.body.items.map((item: { href: string }) => [
        item.href.replace('/produit/', ''),
        item,
      ]),
    );
  }

  const flush = async () => expect(await indexer.flush()).toBe(true);
  const pending = () => prisma.searchOutbox.count();
  const product = (slug: string) =>
    prisma.product.findUniqueOrThrow({ where: { slug } });

  it('n’indexe jamais un brouillon ; publier ajoute, archiver retire', async () => {
    expect([...(await cards()).keys()]).not.toContain('turlutte-brouillon');
    const draft = await product('turlutte-brouillon');
    await prisma.product.update({
      where: { id: draft.id },
      data: { name: 'Brouillon renommé' },
    });
    await flush();
    expect((await cards()).has('turlutte-brouillon')).toBe(false);

    await prisma.product.update({
      where: { id: draft.id },
      data: { status: 'ACTIVE' },
    });
    await flush();
    expect((await cards()).has('turlutte-brouillon')).toBe(true);

    await prisma.product.update({
      where: { id: draft.id },
      data: { status: 'ARCHIVED' },
    });
    await flush();
    expect((await cards()).has('turlutte-brouillon')).toBe(false);
  });

  it('prévient la boutique une fois l’index à jour, pas avant, pas pour rien', async () => {
    const { CacheInvalidationService } =
      await import('../src/cache-invalidation/cache-invalidation.service.js');
    const invalidate = vi
      .spyOn(app.get(CacheInvalidationService), 'invalidate')
      .mockImplementation(() => undefined);
    try {
      await flush();
      invalidate.mockClear();

      // Rien à envoyer : la boutique n'est pas dérangée.
      await flush();
      expect(invalidate).not.toHaveBeenCalled();

      // Un prix modifié : la boutique est prévenue, et l'index est déjà à jour.
      await prisma.productVariant.updateMany({
        where: { product: { slug: 'turlutte-akami' } },
        data: { price: '7.777' },
      });
      let priceAtCall: string | undefined;
      invalidate.mockImplementation(() => {
        priceAtCall = 'appelé';
      });
      await flush();
      expect(invalidate).toHaveBeenCalledTimes(1);
      expect(priceAtCall).toBe('appelé');
      expect((await cards()).get('turlutte-akami')?.price).toBe('7.777');
    } finally {
      invalidate.mockRestore();
    }
  });

  it('retire les produits d’une famille ou d’une marque désactivée', async () => {
    await prisma.category.update({
      where: { slug: 'leurres' },
      data: { isActive: false },
    });
    await flush();
    expect([...(await cards()).keys()].sort()).toEqual([
      'hamecons-akami',
      'moulinet-sans-marque',
    ]);
    await prisma.brand.update({
      where: { slug: 'akami' },
      data: { isActive: false },
    });
    await flush();
    expect([...(await cards()).keys()]).toEqual(['moulinet-sans-marque']);
  });

  it('suit le stock, sans rien envoyer tant que le statut public ne change pas', async () => {
    const variant = await prisma.productVariant.findUniqueOrThrow({
      where: { sku: 'JIG-1' },
    });
    const set = (data: object) =>
      prisma.productVariant.update({ where: { id: variant.id }, data });
    expect(await pending()).toBe(0);
    await set({ stock: 7 });
    await set({ costPrice: '1.000' });
    expect(await pending()).toBe(0);
    await set({ stock: 0 });
    expect(await pending()).toBe(1);
    await flush();
    expect(await pending()).toBe(0);
    expect((await cards()).get('jig-akami')?.stockStatus).toBe('OUT_OF_STOCK');
    const filtered = await search({ inStock: 'false' }).expect(200);
    expect(filtered.body.items.map((i: { href: string }) => i.href)).toContain(
      '/produit/jig-akami',
    );
  });

  it('met à jour la marque renommée, le prix et les photos', async () => {
    await prisma.brand.update({
      where: { slug: 'akami' },
      data: { name: 'Akami Japon' },
    });
    await prisma.productVariant.update({
      where: { sku: 'JIG-1' },
      data: { price: '28.000' },
    });
    const jig = await product('jig-akami');
    await prisma.productImage.create({
      data: {
        productId: jig.id,
        storageKey: 'products/essai',
        alt: 'Jig',
        position: 0,
        width: 400,
        height: 400,
      },
    });
    await flush();
    expect((await cards()).get('jig-akami')).toMatchObject({
      brand: 'Akami Japon',
      price: '28.000',
      image: expect.objectContaining({ alt: 'Jig' }),
    });
    const found = await search({ q: 'japon' }).expect(200);
    expect(found.body.total).toBeGreaterThan(0);
  });

  it('déclare à l’index une caractéristique filtrable ajoutée', async () => {
    const jigs = await prisma.category.findUniqueOrThrow({
      where: { slug: 'jigs' },
    });
    const settings = () =>
      meili.index('products_test').getFilterableAttributes();
    expect(await settings()).not.toContain('attr_profondeur');

    await prisma.attributeDefinition.create({
      data: {
        categoryId: jigs.id,
        key: 'profondeur',
        label: 'Profondeur',
        type: 'NUMBER',
        level: 'PRODUCT',
        filterable: true,
      },
    });
    await prisma.product.update({
      where: { slug: 'jig-akami' },
      data: { attributes: { profondeur: 30 } },
    });
    await flush();

    expect(await settings()).toContain('attr_profondeur');
    const found = await search({
      category: 'jigs',
      'f.profondeur': '10-40',
    }).expect(200);
    expect(found.body.total).toBe(1);
  });

  it('laisse l’admin enregistrer pendant une panne, puis rattrape', async () => {
    const akami = await prisma.brand.findUniqueOrThrow({
      where: { slug: 'akami' },
    });
    cut();

    await admin
      .send('patch', `/api/admin/brands/${akami.id}`)
      .send({ name: 'Akami Panne' })
      .expect(200);
    expect(await pending()).toBeGreaterThan(0);
    expect(await indexer.flush()).toBe(false);
    expect(await pending()).toBeGreaterThan(0);

    const unavailable = await search().expect(503);
    expect(unavailable.body.message).toBe(
      'La recherche est temporairement indisponible. Réessayez dans quelques instants.',
    );
    expect(unavailable.headers['cache-control']).toBe('no-store');
    await request(app.getHttpServer())
      .get('/api/search/suggest?q=tu')
      .expect(503);

    down = false;
    await flush();
    expect(await pending()).toBe(0);
    expect((await cards()).get('jig-akami')?.brand).toBe('Akami Panne');
  });

  it('reconstruit sans interruption et sans perdre une modification', async () => {
    let running = true;
    const totals: number[] = [];
    const statuses: number[] = [];
    const visitor = (async () => {
      while (running) {
        const response = await search();
        statuses.push(response.status);
        totals.push(response.body.total);
      }
    })();
    const rebuild = indexer.reindex();
    await createProduct(prisma, {
      slug: 'ajoute-pendant',
      name: 'Ajouté pendant la reconstruction',
      family: 'jigs',
      age: 9,
      variants: [{ sku: 'NEUF-1', price: '5.000' }],
    });
    // Le traitement périodique peut passer au milieu de la reconstruction.
    await indexer.flush();
    await rebuild;
    await flush();
    running = false;
    await visitor;

    expect(statuses.length).toBeGreaterThan(0);
    expect(new Set(statuses)).toEqual(new Set([200]));
    expect(Math.min(...totals)).toBeGreaterThanOrEqual(5);
    expect((await cards()).has('ajoute-pendant')).toBe(true);
    const { results } = await meili.getRawIndexes({ limit: 100 });
    expect(
      results.filter((index) => index.uid.startsWith('products_test_tmp')),
    ).toEqual([]);
  });
});
