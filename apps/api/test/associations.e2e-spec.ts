// « Souvent achetés ensemble » : recalcul de nuit (commandes livrées), lecture
// publique, complément par famille puis technique, exclusions.
import { NestFastifyApplication } from '@nestjs/platform-fastify';
import request from 'supertest';
import { AssociationsService } from '../src/associations/associations.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { resetCatalog } from './catalog-reset.js';
import { createTestApp } from './create-test-app.js';

describe('Souvent achetés ensemble', () => {
  let app: NestFastifyApplication;
  let prisma: PrismaService;
  let service: AssociationsService;
  let family: string;
  let otherFamily: string;
  let technique: string;
  let seq = 0;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    service = new AssociationsService(prisma);
  });

  beforeEach(async () => {
    await prisma.order.deleteMany();
    await resetCatalog(prisma);
    family = (
      await prisma.category.create({
        data: { name: 'Cannes', slug: 'cannes', type: 'FAMILY' },
      })
    ).id;
    otherFamily = (
      await prisma.category.create({
        data: { name: 'Sacs', slug: 'sacs', type: 'FAMILY' },
      })
    ).id;
    technique = (
      await prisma.category.create({
        data: { name: 'Spinning', slug: 'spinning', type: 'TECHNIQUE' },
      })
    ).id;
  });

  afterAll(async () => {
    await prisma.order.deleteMany();
    await resetCatalog(prisma);
    await app.close();
  });

  const product = (
    slug: string,
    options: {
      family?: string;
      technique?: boolean;
      stock?: number;
      status?: 'ACTIVE' | 'DRAFT' | 'ARCHIVED';
      variants?: number;
    } = {},
  ) =>
    prisma.product.create({
      data: {
        slug,
        name: slug,
        status: options.status ?? 'ACTIVE',
        categories: {
          create: [
            { categoryId: options.family ?? family },
            ...(options.technique ? [{ categoryId: technique }] : []),
          ],
        },
        variants: {
          create: Array.from({ length: options.variants ?? 1 }, (_, i) => ({
            sku: `${slug}-${i}`.toUpperCase(),
            label: '',
            price: '10.000',
            stock: options.stock ?? 5,
            position: i,
          })),
        },
      },
    });

  const order = (
    slugs: string[],
    status: 'DELIVERED' | 'PENDING' | 'CANCELLED' = 'DELIVERED',
  ) => {
    seq += 1;
    return prisma.order.create({
      data: {
        clientRequestId: `req-${seq}-${Date.now()}`,
        payloadHash: 'x',
        status,
        fullName: 'Client',
        phone: '22345678',
        governorate: 'Tunis',
        city: 'Tunis',
        address: 'Rue 1',
        subtotal: '10.000',
        deliveryFee: '0.000',
        total: '10.000',
        items: {
          create: slugs.map((slug) => ({
            productSlug: slug,
            productName: slug,
            sku: slug.toUpperCase(),
            unitPrice: '10.000',
            quantity: 1,
          })),
        },
      },
    });
  };

  const associated = async (slugs: string[], limit?: number) =>
    (
      await request(app.getHttpServer())
        .get('/api/associated')
        .query({ slugs: slugs.join(','), ...(limit ? { limit } : {}) })
        .expect(200)
    ).body.items.map((item: { href: string }) =>
      item.href.replace('/produit/', ''),
    ) as string[];

  describe('recalcul de nuit', () => {
    it('compte les commandes livrées, seulement au-dessus du seuil', async () => {
      await Promise.all(['canne', 'moulinet', 'leurre'].map((s) => product(s)));
      await order(['canne', 'moulinet']);
      await order(['canne', 'moulinet', 'leurre']);
      await order(['canne', 'leurre']); // une seule fois avec le leurre
      // Annulée et en attente : ignorées.
      await order(['canne', 'moulinet', 'leurre'], 'CANCELLED');
      await order(['moulinet', 'leurre'], 'PENDING');

      const kept = await service.recompute();
      const rows = await prisma.productAssociation.findMany({
        include: { product: true, relatedProduct: true },
      });
      const pairs = rows.map(
        (r) => `${r.product.slug}>${r.relatedProduct.slug}:${r.score}`,
      );
      // canne–moulinet : 2 commandes livrées ; canne–leurre : 2 aussi.
      expect(pairs.sort()).toEqual(
        [
          'canne>leurre:2',
          'canne>moulinet:2',
          'leurre>canne:2',
          'moulinet>canne:2',
        ].sort(),
      );
      expect(kept).toBe(4);
    });

    it('recalcule en entier : une paire disparue est retirée, un produit supprimé ignoré', async () => {
      await Promise.all(['a', 'b', 'c'].map((s) => product(s)));
      await order(['a', 'b']);
      await order(['a', 'b']);
      expect(await service.recompute()).toBe(2);
      await order(['a', 'c']);
      await order(['a', 'c']);
      await order(['a', 'fantome']); // produit qui n'existe plus
      await order(['a', 'fantome']);
      await prisma.order.deleteMany({
        where: { items: { some: { productSlug: 'b' } } },
      });
      expect(await service.recompute()).toBe(2);
      const slugs = (
        await prisma.productAssociation.findMany({
          include: { relatedProduct: true },
          where: { product: { slug: 'a' } },
        })
      ).map((row) => row.relatedProduct.slug);
      expect(slugs).toEqual(['c']);
    });

    it('ne garde aucune donnée personnelle', async () => {
      const columns = await prisma.$queryRaw<{ column_name: string }[]>`
        SELECT column_name FROM information_schema.columns
        WHERE table_name = 'ProductAssociation'`;
      expect(columns.map((c) => c.column_name).sort()).toEqual([
        'productId',
        'relatedProductId',
        'score',
        'updatedAt',
      ]);
    });
  });

  describe('lecture publique', () => {
    it('classe les co-achats, jamais le produit lui-même', async () => {
      await Promise.all(['a', 'b', 'c'].map((s) => product(s)));
      await order(['a', 'b']);
      await order(['a', 'b']);
      await order(['a', 'b', 'c']);
      await order(['a', 'c']);
      await service.recompute();
      const items = await associated(['a'], 2);
      expect(items).toEqual(['b', 'c']);
    });

    it('complète par la famille, puis par la technique, quand les co-achats manquent', async () => {
      await product('a', { technique: true });
      await product('meme-famille', { stock: 3 });
      await product('meme-technique', { family: otherFamily, technique: true });
      await product('rien-a-voir', { family: otherFamily });
      expect(await associated(['a'], 4)).toEqual([
        'meme-famille',
        'meme-technique',
      ]);
    });

    it('les co-achats passent avant le complément', async () => {
      await product('a');
      await product('b', { family: otherFamily });
      await product('voisin');
      await order(['a', 'b']);
      await order(['a', 'b']);
      await service.recompute();
      expect(await associated(['a'], 2)).toEqual(['b', 'voisin']);
    });

    it('exclut les produits non publiés, archivés, en rupture ou d’une catégorie inactive', async () => {
      await product('a');
      await product('brouillon', { status: 'DRAFT' });
      await product('archive', { status: 'ARCHIVED' });
      await product('rupture', { stock: 0 });
      await product('ok');
      await product('cache', { family: otherFamily });
      await order(['a', 'brouillon']);
      await order(['a', 'brouillon']);
      await order(['a', 'archive']);
      await order(['a', 'archive']);
      await order(['a', 'rupture']);
      await order(['a', 'rupture']);
      await order(['a', 'cache']);
      await order(['a', 'cache']);
      await service.recompute();
      await prisma.category.update({
        where: { id: otherFamily },
        data: { isActive: false },
      });
      expect(await associated(['a'], 12)).toEqual(['ok']);
    });

    it('donne variantId seulement pour un article à une seule déclinaison', async () => {
      await product('a');
      await product('simple');
      await product('multiple', { variants: 2 });
      const { body } = await request(app.getHttpServer())
        .get('/api/associated')
        .query({ slugs: 'a' })
        .expect(200);
      const byHref = Object.fromEntries(
        body.items.map((item: { href: string; variantId: string | null }) => [
          item.href,
          item.variantId,
        ]),
      );
      expect(byHref['/produit/simple']).toEqual(expect.any(String));
      expect(byHref['/produit/multiple']).toBeNull();
    });

    it('un panier de plusieurs produits : les suggestions excluent tout le panier', async () => {
      await Promise.all(['a', 'b', 'c', 'd'].map((s) => product(s)));
      await order(['a', 'c']);
      await order(['a', 'c']);
      await order(['b', 'c']);
      await order(['b', 'c']);
      await order(['b', 'd']);
      await order(['b', 'd']);
      await service.recompute();
      const items = await associated(['a', 'b'], 4);
      expect(items).toEqual(['c', 'd']);
      expect(items).not.toContain('a');
      expect(items).not.toContain('b');
    });

    it('un produit inconnu ou non publié donne une liste vide', async () => {
      await product('brouillon', { status: 'DRAFT' });
      expect(await associated(['inconnu'])).toEqual([]);
      expect(await associated(['brouillon'])).toEqual([]);
    });

    it('refuse les demandes invalides (400)', async () => {
      const get = (query: Record<string, string>) =>
        request(app.getHttpServer()).get('/api/associated').query(query);
      await get({}).expect(400);
      await get({ slugs: 'A Z' }).expect(400);
      await get({ slugs: "x'; DROP TABLE" }).expect(400);
      await get({ slugs: 'a', limit: '99' }).expect(400);
      await get({ slugs: 'a', limit: '0' }).expect(400);
      await get({
        slugs: Array.from({ length: 21 }, (_, i) => `p${i}`).join(','),
      }).expect(400);
      await get({ slugs: 'a', extra: '1' }).expect(400);
    });

    it('ne renvoie que des clés de la liste blanche, aucune donnée personnelle', async () => {
      await product('a');
      await product('b');
      await order(['a', 'b']);
      await order(['a', 'b']);
      await service.recompute();
      const { body, text } = await request(app.getHttpServer())
        .get('/api/associated')
        .query({ slugs: 'a' })
        .expect(200);
      expect(Object.keys(body)).toEqual(['items']);
      expect(body.items.length).toBeGreaterThan(0);
      // Les mêmes clés que la carte produit du catalogue public, plus variantId.
      const { body: catalog } = await request(app.getHttpServer())
        .get('/api/products')
        .expect(200);
      const allowed = new Set([...Object.keys(catalog.items[0]), 'variantId']);
      for (const item of body.items) {
        for (const key of Object.keys(item)) {
          expect(allowed.has(key), key).toBe(true);
        }
        expect(Object.keys(item)).toEqual(
          expect.arrayContaining(['href', 'name', 'variantId']),
        );
      }
      // Ni le score de co-achat, ni client, téléphone, commande, prix d'achat.
      expect(text).not.toMatch(
        /score|phone|22345678|fullName|Client|orderId|costPrice|purchase/i,
      );
    });
  });
});
