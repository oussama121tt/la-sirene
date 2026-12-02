import { NestFastifyApplication } from '@nestjs/platform-fastify';
import { randomUUID } from 'node:crypto';
import type { AdminRole } from '../src/generated/prisma/client.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createClient, createUser, ORIGIN } from './admin-helpers.js';
import { resetCatalog } from './catalog-reset.js';
import { adminClient } from './catalog-helpers.js';
import { createTestApp } from './create-test-app.js';

const STOCK = '/api/admin/stock';
const NOTIFICATIONS = '/api/admin/notifications';

type Client = Awaited<ReturnType<typeof createClient>>;

describe('Stock (e2e)', () => {
  let app: NestFastifyApplication;
  let prisma: PrismaService;
  let admin: Awaited<ReturnType<typeof adminClient>>;
  const others = {} as Record<Exclude<AdminRole, 'ADMIN'>, Client>;
  let family: string;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    // Un vrai port : les envois simultanés partent ensemble.
    await app.listen(0);
    admin = await adminClient(app);
    for (const role of ['CATALOG', 'PREPARATION', 'SUPPORT'] as const) {
      const user = await createUser(prisma, role);
      others[role] = await createClient(app);
      await others[role].login(user.email).expect(200);
    }
  });

  beforeEach(async () => {
    await resetCatalog(prisma);
    await prisma.auditLog.deleteMany();
    family = (
      await prisma.category.create({
        data: { name: 'Cannes', slug: 'cannes', type: 'FAMILY' },
      })
    ).id;
  });

  afterAll(async () => {
    await resetCatalog(prisma);
    await app.close();
  });

  interface Seed {
    name?: string;
    status?: 'DRAFT' | 'ACTIVE' | 'ARCHIVED';
    stock?: number;
    threshold?: number;
    price?: string | null;
    cost?: string;
    isActive?: boolean;
  }

  let count = 0;
  /** Produit à une variante ; le stock passe par l'API pour être tracé. */
  async function variant({
    name = 'Canne',
    status = 'ACTIVE',
    stock = 0,
    threshold = 3,
    price = '10.000',
    cost,
    isActive = true,
  }: Seed = {}) {
    count += 1;
    const product = await prisma.product.create({
      data: {
        name,
        slug: `p-${count}-${randomUUID()}`,
        status,
        searchText: name.toLowerCase(),
        categories: { create: { categoryId: family } },
        variants: {
          create: {
            sku: `SKU-${count}`,
            label: '',
            price,
            costPrice: cost,
            lowStockThreshold: threshold,
            isActive,
            // Hors de l'application : le test prépare son point de départ.
            stock,
          },
        },
      },
      include: { variants: true },
    });
    return { id: product.variants[0].id, productId: product.id };
  }

  const send = (
    client: Client,
    method: 'post' | 'patch' | 'delete',
    url: string,
  ) =>
    client.agent[method](url)
      .set('Origin', ORIGIN)
      .set('X-CSRF-Token', client.csrfToken);
  const operate = (
    path: string,
    body: object,
    key: string = randomUUID(),
    client: Client = admin,
  ) =>
    send(client, 'post', `${STOCK}/${path}`)
      .set('Idempotency-Key', key)
      .send(body);
  const adjust = (variantId: string, body: object, key?: string) =>
    operate('adjustments', { variantId, motif: 'INVENTORY', ...body }, key);
  const count_ = (variantId: string, counted: number) =>
    adjust(variantId, { counted }).expect(200);
  const stockOf = async (id: string) =>
    (await prisma.productVariant.findUniqueOrThrow({ where: { id } })).stock;
  const notifications = () =>
    prisma.adminNotification.findMany({ orderBy: { createdAt: 'asc' } });

  it('20 sorties simultanées de 1 sur 10 : 10 réussites, 10 refus', async () => {
    const { id } = await variant({ stock: 10 });
    const results = await Promise.all(
      Array.from({ length: 20 }, () =>
        adjust(id, { delta: -1, motif: 'BREAKAGE' }),
      ),
    );

    expect(results.map((res) => res.status).sort((a, b) => a - b)).toEqual([
      ...Array(10).fill(200),
      ...Array(10).fill(422),
    ]);
    expect(results.find((res) => res.status === 422)!.body.message).toBe(
      'Stock insuffisant : il en reste 0.',
    );
    expect(await stockOf(id)).toBe(0);
    const movements = await prisma.stockMovement.findMany({
      orderBy: { stockAfter: 'desc' },
    });
    expect(movements.map((m) => [m.stockBefore, m.stockAfter])).toEqual(
      Array.from({ length: 10 }, (_, i) => [10 - i, 9 - i]),
    );
  });

  it('la base refuse elle aussi un stock négatif', async () => {
    const { id } = await variant({ stock: 1 });
    await expect(
      prisma.$executeRaw`UPDATE "ProductVariant" SET stock = -1 WHERE id = ${id}`,
    ).rejects.toThrow('ProductVariant_stock_check');
  });

  describe('double envoi', () => {
    it('la même clé ne fait qu’un mouvement et rend le même résultat', async () => {
      const { id } = await variant({ stock: 2 });
      const key = randomUUID();
      const body = { lines: [{ variantId: id, quantity: 5 }] };

      const first = await operate('receptions', body, key).expect(200);
      const second = await operate('receptions', body, key).expect(200);

      expect(second.body).toEqual(first.body);
      expect(first.body).toEqual({
        articles: 5,
        lines: [{ variantId: id, stockBefore: 2, stockAfter: 7, delta: 5 }],
      });
      expect(await stockOf(id)).toBe(7);
      expect(await prisma.stockMovement.count()).toBe(1);
      expect(
        await prisma.auditLog.count({
          where: { action: 'STOCK_RECEPTION' },
        }),
      ).toBe(1);
    });

    it('deux envois simultanés de la même clé : un seul mouvement', async () => {
      const { id } = await variant();
      const key = randomUUID();
      const results = await Promise.all(
        Array.from({ length: 5 }, () =>
          operate('returns', { variantId: id, quantity: 3 }, key),
        ),
      );
      expect(results.map((res) => res.status)).toEqual(Array(5).fill(200));
      for (const res of results) {
        expect(res.body).toEqual(results[0].body);
      }
      expect(await stockOf(id)).toBe(3);
      expect(await prisma.stockMovement.count()).toBe(1);
    });

    it('refuse la clé réutilisée pour autre chose, ou par un autre', async () => {
      const { id } = await variant();
      const key = randomUUID();
      await operate('returns', { variantId: id, quantity: 1 }, key).expect(200);
      await operate('returns', { variantId: id, quantity: 2 }, key).expect(409);
      await operate(
        'returns',
        { variantId: id, quantity: 1 },
        key,
        others.PREPARATION,
      ).expect(409);
      expect(await stockOf(id)).toBe(1);
    });

    it('une opération refusée libère sa clé', async () => {
      const { id } = await variant({ stock: 1 });
      const key = randomUUID();
      await adjust(id, { delta: -2 }, key).expect(422);
      await count_(id, 5);
      await adjust(id, { delta: -2 }, key).expect(200);
      expect(await stockOf(id)).toBe(3);
    });

    it('exige une clé au format UUID', async () => {
      const { id } = await variant();
      const body = { variantId: id, quantity: 1 };
      await send(admin, 'post', `${STOCK}/returns`).send(body).expect(400);
      await operate('returns', body, 'abc').expect(400);
      expect(await prisma.stockMovement.count()).toBe(0);
    });
  });

  describe('réception', () => {
    it('est tout ou rien', async () => {
      const first = await variant({ stock: 1 });
      const second = await variant({ stock: 1 });
      const lines = (extra: object) => ({
        lines: [{ variantId: first.id, quantity: 4 }, extra],
      });

      await operate(
        'receptions',
        lines({ variantId: 'inconnue', quantity: 1 }),
      ).expect(404);
      for (const quantity of [0, -1, 10_001, 1.5]) {
        const res = await operate(
          'receptions',
          lines({ variantId: second.id, quantity }),
        ).expect(400);
        expect(res.body.errors).toHaveProperty('lines');
      }
      expect(await stockOf(first.id)).toBe(1);
      expect(await prisma.stockMovement.count()).toBe(0);
      expect(await prisma.stockOperation.count()).toBe(0);
    });

    it('enregistre référence, note et prix d’achat, appliqué sur demande', async () => {
      const first = await variant({ cost: '5.000' });
      const second = await variant({ cost: '5.000' });

      const res = await operate('receptions', {
        reference: ' BL-42 ',
        note: 'Arrivage',
        lines: [
          {
            variantId: first.id,
            quantity: 3,
            costPrice: '6.500',
            updateCostPrice: true,
          },
          { variantId: second.id, quantity: 2, costPrice: '7.000' },
          { variantId: second.id, quantity: 1, costPrice: '7.000' },
        ],
      }).expect(200);

      expect(res.body.articles).toBe(6);
      expect(
        await prisma.stockMovement.findMany({ orderBy: { delta: 'asc' } }),
      ).toMatchObject([
        {
          delta: 3,
          reason: 'RESTOCK',
          reference: 'BL-42',
          note: 'Arrivage',
          actorId: admin.id,
        },
        { delta: 3 },
      ]);
      const costs = await Promise.all(
        [first.id, second.id].map(async (id) =>
          (
            await prisma.productVariant.findUniqueOrThrow({ where: { id } })
          ).costPrice?.toFixed(3),
        ),
      );
      expect(costs).toEqual(['6.500', '5.000']);
    });
  });

  describe('correction et inventaire', () => {
    it('calcule l’écart d’après la quantité comptée', async () => {
      const { id } = await variant({ stock: 8 });
      const res = await count_(id, 6);
      expect(res.body.lines).toEqual([
        { variantId: id, stockBefore: 8, stockAfter: 6, delta: -2 },
      ]);
      expect(await prisma.stockMovement.findFirst()).toMatchObject({
        reason: 'ADJUSTMENT',
        motif: 'INVENTORY',
        delta: -2,
      });
    });

    it('n’enregistre rien quand l’écart est nul', async () => {
      const { id } = await variant({ stock: 8 });
      const res = await count_(id, 8);
      expect(res.body.articles).toBe(0);
      expect(await prisma.stockMovement.count()).toBe(0);
      expect(
        await prisma.auditLog.count({
          where: { action: 'STOCK_ADJUSTMENT' },
        }),
      ).toBe(0);
    });

    it('exige un motif, et une note pour « Autre »', async () => {
      const { id } = await variant({ stock: 8 });
      await operate('adjustments', { variantId: id, delta: 1 }).expect(400);
      await adjust(id, { delta: 1, motif: 'INITIAL' }).expect(400);
      const other = await adjust(id, { delta: 1, motif: 'OTHER' }).expect(400);
      expect(other.body.errors.note).toContain('Précisez');
      await adjust(id, { delta: 1, motif: 'OTHER', note: 'Cadeau' }).expect(
        200,
      );
      for (const body of [{}, { delta: 1, counted: 3 }, { delta: 0 }]) {
        await adjust(id, body).expect(400);
      }
    });
  });

  describe('alerte de stock bas', () => {
    const state = async (id: string) => {
      const row = await prisma.productVariant.findUniqueOrThrow({
        where: { id },
      });
      return {
        types: (await notifications()).map((n) => n.type),
        low: row.lowStockNotifiedAt !== null,
        out: row.outOfStockNotifiedAt !== null,
      };
    };

    it('5 → 3 → 2 → 0 → 8 → 3', async () => {
      const { id } = await variant({ name: 'Canne', stock: 5 });

      await count_(id, 3);
      expect(await state(id)).toEqual({
        types: ['LOW_STOCK'],
        low: true,
        out: false,
      });
      await count_(id, 2);
      expect((await state(id)).types).toEqual(['LOW_STOCK']);
      await count_(id, 0);
      expect(await state(id)).toEqual({
        types: ['LOW_STOCK', 'OUT_OF_STOCK'],
        low: true,
        out: true,
      });
      await count_(id, 8);
      expect(await state(id)).toMatchObject({ low: false, out: false });
      await count_(id, 3);
      expect((await state(id)).types).toEqual([
        'LOW_STOCK',
        'OUT_OF_STOCK',
        'LOW_STOCK',
      ]);
      expect((await notifications())[0]).toMatchObject({
        variantId: id,
        delivery: 'PENDING',
        readAt: null,
        message:
          'Stock bas : Canne (SKU-' +
          count +
          '), 3 en stock pour un seuil de 3.',
      });
    });

    it('directement à 0 : la rupture seule, une fois', async () => {
      const { id } = await variant({ stock: 5 });
      await count_(id, 0);
      await count_(id, 2);
      await count_(id, 0);
      expect(await state(id)).toEqual({
        types: ['OUT_OF_STOCK'],
        low: true,
        out: true,
      });
    });

    it('un brouillon alerte comme un produit publié', async () => {
      const { id } = await variant({ stock: 5, status: 'DRAFT' });
      await count_(id, 2);
      await count_(id, 0);
      expect(await state(id)).toEqual({
        types: ['LOW_STOCK', 'OUT_OF_STOCK'],
        low: true,
        out: true,
      });
    });

    it.each([
      ['une variante inactive', { isActive: false }],
      ['un produit archivé', { status: 'ARCHIVED' as const }],
    ])('rien pour %s', async (_, extra) => {
      const { id } = await variant({ stock: 5, ...extra });
      await count_(id, 2);
      await count_(id, 0);
      expect(await state(id)).toEqual({ types: [], low: false, out: false });
    });

    it('réévalue quand le seuil change', async () => {
      const { id, productId } = await variant({ stock: 5, threshold: 3 });
      const setThreshold = async (lowStockThreshold: number) => {
        const product = await prisma.product.findUniqueOrThrow({
          where: { id: productId },
        });
        // Brouillon : la règle de publication ne gêne pas ce test.
        await send(
          admin,
          'patch',
          `/api/admin/products/${productId}/variants/${id}`,
        )
          .send({ updatedAt: product.updatedAt, lowStockThreshold })
          .expect(200);
      };

      await setThreshold(6);
      expect(await state(id)).toMatchObject({
        types: ['LOW_STOCK'],
        low: true,
      });
      await setThreshold(7);
      expect((await state(id)).types).toEqual(['LOW_STOCK']);
      await setThreshold(2);
      expect(await state(id)).toMatchObject({ low: false });
      await setThreshold(5);
      expect((await state(id)).types).toEqual(['LOW_STOCK', 'LOW_STOCK']);
    });

    describe('à la mise en vente', () => {
      const productOf = (id: string) =>
        prisma.product.findUniqueOrThrow({ where: { id } });
      const setStatus = async (productId: string, status: string) =>
        send(admin, 'patch', `/api/admin/products/${productId}/status`)
          .send({
            updatedAt: (await productOf(productId)).updatedAt,
            status,
          })
          .expect(200);
      const publishable = async (stock: number) => {
        const item = await variant({ stock, status: 'DRAFT' });
        await prisma.productImage.create({
          data: {
            productId: item.productId,
            storageKey: `products/${randomUUID()}`,
            alt: 'a',
            width: 1,
            height: 1,
          },
        });
        return item;
      };
      const types = async () => (await notifications()).map((n) => n.type);

      it.each([
        [2, ['LOW_STOCK']],
        [0, ['OUT_OF_STOCK']],
        [9, []],
      ])(
        'publier avec un stock de %i, une seule fois',
        async (stock, expected) => {
          const { productId } = await publishable(stock);
          await setStatus(productId, 'ACTIVE');
          expect(await types()).toEqual(expected);
          // Archiver, remettre en brouillon, republier : rien de plus.
          await setStatus(productId, 'ARCHIVED');
          await setStatus(productId, 'DRAFT');
          await setStatus(productId, 'ACTIVE');
          expect(await types()).toEqual(expected);
        },
      );

      it('réactiver un produit archivé évalue l’alerte', async () => {
        const { id, productId } = await publishable(9);
        await setStatus(productId, 'ACTIVE');
        await setStatus(productId, 'ARCHIVED');
        // Le stock baisse pendant l'archivage : aucune alerte.
        await count_(id, 1);
        expect(await types()).toEqual([]);
        // Le brouillon alerte aussi : la variante est à 1, sous son seuil.
        await setStatus(productId, 'DRAFT');
        expect(await types()).toEqual(['LOW_STOCK']);
        await setStatus(productId, 'ACTIVE');
        expect(await types()).toEqual(['LOW_STOCK']);
      });

      it('réactiver une variante évalue l’alerte', async () => {
        const { id, productId } = await variant({
          stock: 1,
          isActive: false,
        });
        const toggle = async (isActive: boolean) =>
          send(
            admin,
            'patch',
            `/api/admin/products/${productId}/variants/${id}`,
          ).send({
            updatedAt: (await productOf(productId)).updatedAt,
            isActive,
          });
        // Un produit publié sans variante active : état préparé à la main.
        expect((await toggle(true)).status).toBe(200);
        expect(await types()).toEqual(['LOW_STOCK']);
        await count_(id, 9);
        await count_(id, 0);
        expect(await types()).toEqual(['LOW_STOCK', 'OUT_OF_STOCK']);
      });
    });

    it('naît dans la même transaction que le mouvement', async () => {
      const first = await variant({ stock: 5 });
      // La seconde ligne échoue : ni mouvement, ni alerte pour la première.
      await operate('receptions', {
        lines: [
          { variantId: first.id, quantity: 1 },
          { variantId: 'zzz', quantity: 1 },
        ],
      }).expect(404);
      expect(await notifications()).toEqual([]);
    });
  });

  describe('notifications', () => {
    it('compte les non lues, les liste d’abord et les marque lues', async () => {
      const a = await variant({ name: 'A', stock: 5 });
      const b = await variant({ name: 'B', stock: 5 });
      await count_(a.id, 1);
      await count_(b.id, 0);
      const unread = async () =>
        (await admin.get(`${NOTIFICATIONS}/unread-count`).expect(200)).body
          .count;
      const list = async () =>
        (await admin.get(NOTIFICATIONS).expect(200)).body;
      expect(await unread()).toBe(2);

      const newest = (await list()).items[0];
      expect(newest).toMatchObject({
        type: 'OUT_OF_STOCK',
        productId: b.productId,
        read: false,
      });
      await send(admin, 'patch', `${NOTIFICATIONS}/${newest.id}/read`).expect(
        204,
      );
      expect(await unread()).toBe(1);
      expect(
        (await list()).items.map((n: { read: boolean }) => n.read),
      ).toEqual([false, true]);
      await send(admin, 'patch', `${NOTIFICATIONS}/read-all`).expect(204);
      expect(await unread()).toBe(0);
      await send(admin, 'patch', `${NOTIFICATIONS}/inconnue/read`).expect(404);
      expect(
        (await prisma.auditLog.findMany({ orderBy: { createdAt: 'asc' } }))
          .map((log) => log.action)
          .filter((action) => action.startsWith('NOTIFICATION')),
      ).toEqual(['NOTIFICATION_READ', 'NOTIFICATIONS_READ_ALL']);
    });
  });

  describe('rôles', () => {
    it('PREPARATION réceptionne et corrige', async () => {
      const { id } = await variant({ stock: 4 });
      const client = others.PREPARATION;
      await operate(
        'receptions',
        { lines: [{ variantId: id, quantity: 2 }] },
        randomUUID(),
        client,
      ).expect(200);
      await operate(
        'adjustments',
        { variantId: id, motif: 'LOSS', delta: -1 },
        randomUUID(),
        client,
      ).expect(200);
      expect(await stockOf(id)).toBe(5);
    });

    it('SUPPORT lit sans rien modifier', async () => {
      const { id } = await variant({ stock: 4 });
      const client = others.SUPPORT;
      for (const path of [
        `${STOCK}/variants`,
        `${STOCK}/lookup?code=SKU-${count}`,
        `${STOCK}/movements`,
        NOTIFICATIONS,
        `${NOTIFICATIONS}/unread-count`,
      ]) {
        await client.get(path).expect(200);
      }
      for (const [path, body] of [
        ['receptions', { lines: [{ variantId: id, quantity: 1 }] }],
        ['adjustments', { variantId: id, motif: 'LOSS', delta: -1 }],
        ['returns', { variantId: id, quantity: 1 }],
      ] as const) {
        await operate(path, body, randomUUID(), client).expect(403);
      }
      await send(client, 'patch', `${NOTIFICATIONS}/read-all`).expect(403);
      expect(await stockOf(id)).toBe(4);
    });

    it('réserve les prix d’achat et la valeur à ADMIN', async () => {
      const { id } = await variant({ stock: 4, cost: '5.000' });
      await operate('receptions', {
        lines: [{ variantId: id, quantity: 1, costPrice: '6.000' }],
      }).expect(200);

      for (const role of ['CATALOG', 'PREPARATION', 'SUPPORT'] as const) {
        const client = others[role];
        await client.get(`${STOCK}/value`).expect(403);
        for (const path of ['variants', 'movements']) {
          const res = await client.get(`${STOCK}/${path}`).expect(200);
          expect(res.body.items[0]).not.toHaveProperty('costPrice');
          expect(res.text).not.toContain('6.000');
          expect(res.text).not.toContain('5.000');
        }
      }
      for (const line of [
        { costPrice: '1.000' },
        { costPrice: null },
        { updateCostPrice: false },
      ]) {
        await operate(
          'receptions',
          { lines: [{ variantId: id, quantity: 1, ...line }] },
          randomUUID(),
          others.CATALOG,
        ).expect(403);
      }
      const res = await admin.get(`${STOCK}/movements`).expect(200);
      expect(res.body.items[0].costPrice).toBe('6.000');
    });

    it('catégories et marques : lecture pour tous, écriture refusée', async () => {
      for (const role of ['PREPARATION', 'SUPPORT'] as const) {
        const client = others[role];
        await client.get('/api/admin/categories').expect(200);
        await client.get('/api/admin/brands').expect(200);
        await send(client, 'post', '/api/admin/categories')
          .send({ name: 'Non', type: 'FAMILY' })
          .expect(403);
        await send(client, 'patch', `/api/admin/categories/${family}`)
          .send({ name: 'Non' })
          .expect(403);
        await send(client, 'delete', `/api/admin/categories/${family}`).expect(
          403,
        );
        await send(client, 'post', '/api/admin/brands')
          .send({ name: 'Non' })
          .expect(403);
        await send(client, 'delete', '/api/admin/brands/x').expect(403);
      }
    });

    it('exige une session et le jeton CSRF', async () => {
      const anonymous = await createClient(app);
      await anonymous.get(`${STOCK}/variants`).expect(401);
      const { id } = await variant();
      await admin.agent
        .post(`${STOCK}/returns`)
        .set('Origin', ORIGIN)
        .set('Idempotency-Key', randomUUID())
        .send({ variantId: id, quantity: 1 })
        .expect(403);
    });
  });

  it('calcule la valeur du stock exactement, en millimes', async () => {
    // 3 × 0,100 + 1 × 0,200 : le piège classique des nombres à virgule.
    await variant({ stock: 3, cost: '0.100', price: '0.200' });
    await variant({ stock: 1, cost: '0.200', price: '100000.000' });
    await variant({ stock: 7, price: null, status: 'DRAFT' });

    const res = await admin.get(`${STOCK}/value`).expect(200);
    expect(res.body).toEqual({
      purchaseMillimes: '500',
      saleMillimes: '100000600',
      variantsWithoutCost: 1,
    });
  });

  describe('liste et historique', () => {
    it('liste par stock croissant, avec filtres, recherche et scan', async () => {
      const low = await variant({ name: 'Canne pêche', stock: 2 });
      await variant({ name: 'Moulinet', stock: 0 });
      await variant({ name: 'Fil', stock: 20 });
      await variant({
        name: 'Brouillon',
        stock: 0,
        status: 'DRAFT',
        price: null,
      });
      await prisma.productVariant.update({
        where: { id: low.id },
        data: { ean: '4006381333931' },
      });
      const list = async (query = '') =>
        (await admin.get(`${STOCK}/variants${query}`).expect(200)).body;
      const names = async (query = '') =>
        (await list(query)).items.map(
          (item: { productName: string }) => item.productName,
        );

      const all = await list();
      expect(all.items.map((i: { stock: number }) => i.stock)).toEqual([
        0, 0, 2, 20,
      ]);
      expect(
        all.items.map((i: { stockStatus: string | null }) => i.stockStatus),
      ).toEqual([null, 'OUT', 'LOW', 'OK']);
      expect(await names('?outOfStock=true&search=moulinet')).toEqual([
        'Moulinet',
      ]);
      // Le brouillon sans prix n'a ni badge ni place dans ces filtres.
      expect(await names('?lowStock=true&sort=name')).toEqual([
        'Canne pêche',
        'Moulinet',
      ]);
      expect(await names('?search=PECHE')).toEqual(['Canne pêche']);
      expect(await names('?search=4006381333931')).toEqual(['Canne pêche']);
      expect(await names(`?familyId=${family}&pageSize=1&page=4`)).toEqual([
        'Fil',
      ]);
      expect(await names('?brandId=aucune')).toEqual([]);

      const found = await admin
        .get(`${STOCK}/lookup?code=4006381333931`)
        .expect(200);
      expect(found.body).toMatchObject({ variantId: low.id, stock: 2 });
      await admin.get(`${STOCK}/lookup?code=sku-${count}`).expect(200);
      await admin.get(`${STOCK}/lookup?code=SKU-`).expect(404);

      // Le lien d'une alerte : une variante par son identifiant.
      const byId = await admin.get(`${STOCK}/variants/${low.id}`).expect(200);
      expect(byId.body).toMatchObject({ variantId: low.id, stock: 2 });
      await admin.get(`${STOCK}/variants/inconnue`).expect(404);
      const prep = await others.PREPARATION.get(
        `${STOCK}/variants/${low.id}`,
      ).expect(200);
      expect(prep.body.costPrice).toBeUndefined();
    });

    it('filtre et pagine l’historique', async () => {
      const a = await variant({ name: 'A', stock: 1 });
      const b = await variant({ name: 'B', stock: 1 });
      await operate('receptions', {
        reference: 'BL-1',
        lines: [{ variantId: a.id, quantity: 5 }],
      }).expect(200);
      await count_(b.id, 0);
      await operate(
        'returns',
        { variantId: a.id, quantity: 1 },
        randomUUID(),
        others.PREPARATION,
      ).expect(200);
      // Un mouvement d'hier à 23 h 30, heure de Tunis.
      await prisma.stockMovement.updateMany({
        where: { reason: 'RESTOCK' },
        data: { createdAt: new Date('2026-01-01T22:30:00.000Z') },
      });
      const list = async (query = '') =>
        (await admin.get(`${STOCK}/movements${query}`).expect(200)).body;
      const reasons = async (query: string) =>
        (await list(query)).items.map((m: { reason: string }) => m.reason);

      expect(await list()).toMatchObject({ total: 3, page: 1 });
      expect(await reasons('')).toEqual(['RETURN', 'ADJUSTMENT', 'RESTOCK']);
      expect(await reasons('?pageSize=1&page=2')).toEqual(['ADJUSTMENT']);
      expect(await reasons(`?productId=${a.productId}`)).toEqual([
        'RETURN',
        'RESTOCK',
      ]);
      expect(await reasons(`?variantId=${b.id}`)).toEqual(['ADJUSTMENT']);
      expect(await reasons('?reason=RETURN')).toEqual(['RETURN']);
      expect(await reasons(`?actorId=${admin.id}`)).toEqual([
        'ADJUSTMENT',
        'RESTOCK',
      ]);
      expect(await reasons('?from=2026-01-01&to=2026-01-01')).toEqual([
        'RESTOCK',
      ]);
      expect(await reasons('?from=2026-01-02&to=2026-01-02')).toEqual([]);
      await admin.get(`${STOCK}/movements?from=hier`).expect(400);

      const [reception] = (await list('?reason=RESTOCK')).items;
      expect(reception).toMatchObject({
        delta: 5,
        stockBefore: 1,
        stockAfter: 6,
        reference: 'BL-1',
        productName: 'A',
        actor: { id: admin.id, name: 'Testeur' },
      });
    });
  });
});
