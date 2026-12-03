import { NestFastifyApplication } from '@nestjs/platform-fastify';
import { randomUUID } from 'node:crypto';
import { Logger } from '@nestjs/common';
import { vi } from 'vitest';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { adminClient } from './catalog-helpers.js';
import { resetCatalog } from './catalog-reset.js';
import { createTestApp } from './create-test-app.js';

describe('Invalidation du cache public (intégration)', () => {
  let app: NestFastifyApplication;
  let prisma: PrismaService;
  let admin: Awaited<ReturnType<typeof adminClient>>;
  let familyId: string;
  let brandId: string;

  beforeAll(async () => {
    app = await createTestApp();
    await app.listen(0);
    prisma = app.get(PrismaService);
    admin = await adminClient(app);
  });

  beforeEach(async () => {
    await resetCatalog(prisma);
    familyId = (
      await prisma.category.create({
        data: { name: 'Cannes', slug: 'cannes', type: 'FAMILY' },
      })
    ).id;
    brandId = (
      await prisma.brand.create({ data: { name: 'Akami', slug: 'akami' } })
    ).id;
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  afterAll(async () => {
    await resetCatalog(prisma);
    await app.close();
  });

  const makeProduct = async (stock = 8) =>
    prisma.product.create({
      data: {
        name: 'Canne test',
        slug: 'canne-test',
        status: 'ACTIVE',
        brandId,
        categories: { create: { categoryId: familyId } },
        variants: {
          create: {
            sku: `SKU-${randomUUID()}`,
            label: '4,20 m',
            price: '20.000',
            stock,
            lowStockThreshold: 3,
          },
        },
      },
      include: { variants: true },
    });

  it('invalide le catalogue après une modification produit validée', async () => {
    const product = await makeProduct();
    const fetchMock = vi.fn(async (_url: URL, _init: RequestInit) => {
      expect(
        (await prisma.product.findUniqueOrThrow({ where: { id: product.id } }))
          .name,
      ).toBe('Canne renommée');
      return new Response(null, { status: 200 });
    });
    vi.stubGlobal('fetch', fetchMock);
    const detail = await admin
      .get(`/api/admin/products/${product.id}`)
      .expect(200);
    await admin
      .send('patch', `/api/admin/products/${product.id}`)
      .send({ updatedAt: detail.body.updatedAt, name: 'Canne renommée' })
      .expect(200);
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1), {
      timeout: 1000,
    });
    expect(fetchMock.mock.calls[0]![1]).toMatchObject({
      method: 'POST',
      body: JSON.stringify({ tags: ['catalogue'] }),
    });
  });

  it('n’invalide le cache stock que lorsque le statut public change', async () => {
    const product = await makeProduct(8);
    const variantId = product.variants[0].id;
    const fetchMock = vi.fn(async (_url: URL, _init: RequestInit) => {
      expect(
        (
          await prisma.productVariant.findUniqueOrThrow({
            where: { id: variantId },
          })
        ).stock,
      ).toBe(3);
      return new Response(null, { status: 200 });
    });
    vi.stubGlobal('fetch', fetchMock);
    const adjust = (delta: number) =>
      admin
        .send('post', '/api/admin/stock/adjustments')
        .set('Idempotency-Key', randomUUID())
        .send({ variantId, delta, motif: 'BREAKAGE' });
    await adjust(-1).expect(200); // 8 → 7 : toujours IN_STOCK
    await new Promise((resolve) => setTimeout(resolve, 80));
    expect(fetchMock).not.toHaveBeenCalled();
    await prisma.productVariant.update({
      where: { id: variantId },
      data: { stock: 4 },
    });
    await adjust(-1).expect(200); // 4 → 3 : IN_STOCK → LOW_STOCK
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1), {
      timeout: 1000,
    });
    expect(JSON.parse(fetchMock.mock.calls[0]![1].body as string)).toEqual({
      tags: ['catalogue'],
    });
  });

  it('laisse réussir les écritures admin quand la boutique ne répond pas', async () => {
    const product = await makeProduct();
    const fetchMock = vi.fn(
      (_url: URL, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          const signal = init?.signal;
          if (signal)
            signal.addEventListener('abort', () => reject(signal.reason), {
              once: true,
            });
        }),
    );
    vi.stubGlobal('fetch', fetchMock);
    const errorLog = vi
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);
    const detail = await admin
      .get(`/api/admin/products/${product.id}`)
      .expect(200);
    const startedAt = Date.now();
    const response = await admin
      .send('patch', `/api/admin/products/${product.id}`)
      .send({ updatedAt: detail.body.updatedAt, name: 'Canne maintenue' })
      .expect(200);
    expect(response.body.name).toBe('Canne maintenue');
    expect(Date.now() - startedAt).toBeLessThan(4000);
    await vi.waitFor(() => expect(errorLog).toHaveBeenCalled(), {
      timeout: 3500,
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
