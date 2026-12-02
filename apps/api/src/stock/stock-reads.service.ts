import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import type { AdminRole } from '../generated/prisma/client.js';
import { ImagesService } from '../media/images.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { formatMoney } from '../products/money.js';
import { normalizeSearch, variantStockStatus } from '../products/rules.js';
import type { MovementsQueryDto, StockQueryDto } from './stock.dto.js';

const PAGE_SIZE = 25;

// Nom et libellé sans accents, comme la recherche des produits.
const plain = (column: Prisma.Sql) => Prisma.sql`translate(
  replace(replace(lower(${column}), 'œ', 'oe'), 'æ', 'ae'),
  'àáâãäåçèéêëìíîïñòóôõöùúûüýÿ', 'aaaaaaceeeeiiiinooooouuuuyy')`;

const SEARCHED = Prisma.sql`concat_ws(' ',
  ${plain(Prisma.sql`p.name`)}, ${plain(Prisma.sql`v.label`)},
  lower(replace(v.sku, '-', ' ')), v.ean)`;

function variantFilters(query: StockQueryDto): Prisma.Sql {
  const where: Prisma.Sql[] = [Prisma.sql`TRUE`];
  if (query.search?.trim()) {
    const words = normalizeSearch(query.search).split(' ').filter(Boolean);
    if (!words.length) {
      where.push(Prisma.sql`FALSE`);
    }
    // Lettres et chiffres seulement : aucun joker de LIKE possible.
    for (const word of words) {
      where.push(Prisma.sql`${SEARCHED} LIKE ${`%${word}%`}`);
    }
  }
  // Sans badge (brouillon sans prix), pas dans les filtres de stock non plus.
  if (query.lowStock === 'true' || query.outOfStock === 'true') {
    where.push(Prisma.sql`(p.status <> 'DRAFT' OR v.price IS NOT NULL)`);
  }
  if (query.lowStock === 'true') {
    where.push(Prisma.sql`v.stock <= v."lowStockThreshold"`);
  }
  if (query.outOfStock === 'true') {
    where.push(Prisma.sql`v.stock = 0`);
  }
  if (query.brandId) {
    where.push(Prisma.sql`p."brandId" = ${query.brandId}`);
  }
  if (query.familyId) {
    where.push(Prisma.sql`EXISTS (
      SELECT 1 FROM "ProductCategory" pc
      JOIN "Category" c ON c.id = pc."categoryId"
      WHERE pc."productId" = p.id AND c.type = 'FAMILY'
        AND (c.id = ${query.familyId} OR c."parentId" = ${query.familyId}))`);
  }
  return Prisma.join(where, ' AND ');
}

/** Un jour à Tunis (UTC+1, sans heure d'été). */
const dayStart = (day: string, offset = 0) => {
  const date = new Date(`${day}T00:00:00+01:00`);
  return Number.isNaN(date.getTime())
    ? undefined
    : new Date(date.getTime() + offset * 86_400_000);
};

@Injectable()
export class StockReadsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly images: ImagesService,
  ) {}

  async variants(query: StockQueryDto, role: AdminRole) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? PAGE_SIZE;
    const where = variantFilters(query);
    const direction = Prisma.raw(query.order === 'desc' ? 'DESC' : 'ASC');
    const sort =
      query.sort === 'name' ? Prisma.sql`p."searchText"` : Prisma.sql`v.stock`;
    const from = Prisma.sql`"ProductVariant" v
      JOIN "Product" p ON p.id = v."productId"`;

    const [{ total }] = await this.prisma.$queryRaw<{ total: number }[]>`
      SELECT count(*)::int AS total FROM ${from} WHERE ${where}`;
    const ids = (
      await this.prisma.$queryRaw<{ id: string }[]>`
        SELECT v.id FROM ${from} WHERE ${where}
        ORDER BY ${sort} ${direction}, p."searchText", v.position, v.id
        LIMIT ${pageSize} OFFSET ${(page - 1) * pageSize}`
    ).map((row) => row.id);
    return { items: await this.items(ids, role), total, page, pageSize };
  }

  /** Une variante par son identifiant : le lien d'une alerte de stock. */
  async variant(id: string, role: AdminRole) {
    const [item] = await this.items([id], role);
    if (!item) {
      throw new NotFoundException('Variante introuvable.');
    }
    return item;
  }

  /** Code-barres ou SKU exact : le scanner. */
  async lookup(code: string, role: AdminRole) {
    const variant = await this.prisma.productVariant.findFirst({
      where: { OR: [{ ean: code }, { sku: code.toUpperCase() }] },
      select: { id: true },
    });
    if (!variant) {
      throw new NotFoundException('Aucun produit avec ce code.');
    }
    return (await this.items([variant.id], role))[0];
  }

  private async items(ids: string[], role: AdminRole) {
    const rows = await this.prisma.productVariant.findMany({
      where: { id: { in: ids } },
      include: {
        product: {
          select: {
            id: true,
            name: true,
            status: true,
            images: { where: { position: 0 }, take: 1 },
          },
        },
      },
    });
    const byId = new Map(rows.map((row) => [row.id, row]));
    return ids.flatMap((id) => {
      const row = byId.get(id);
      if (!row) {
        return [];
      }
      const image = row.product.images[0];
      return [
        {
          variantId: row.id,
          productId: row.product.id,
          productName: row.product.name,
          productStatus: row.product.status,
          label: row.label,
          sku: row.sku,
          ean: row.ean,
          image: image
            ? { alt: image.alt, urls: this.images.urls(image.storageKey) }
            : null,
          stock: row.stock,
          lowStockThreshold: row.lowStockThreshold,
          stockStatus: variantStockStatus(
            row.product.status,
            row.price !== null,
            row,
          ),
          ...(role === 'ADMIN'
            ? { costPrice: formatMoney(row.costPrice) }
            : {}),
        },
      ];
    });
  }

  async movements(query: MovementsQueryDto, role: AdminRole) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? PAGE_SIZE;
    const where: Prisma.StockMovementWhereInput = {
      variantId: query.variantId,
      variant: query.productId ? { productId: query.productId } : undefined,
      reason: query.reason,
      actorId: query.actorId,
      createdAt: {
        gte: query.from ? dayStart(query.from) : undefined,
        lt: query.to ? dayStart(query.to, 1) : undefined,
      },
    };
    const [total, rows] = await Promise.all([
      this.prisma.stockMovement.count({ where }),
      this.prisma.stockMovement.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          variant: {
            select: {
              sku: true,
              label: true,
              product: { select: { id: true, name: true } },
            },
          },
        },
      }),
    ]);
    const actors = new Map(
      (
        await this.prisma.adminUser.findMany({
          where: { id: { in: rows.flatMap((row) => row.actorId ?? []) } },
          select: { id: true, name: true },
        })
      ).map((user) => [user.id, user.name]),
    );
    return {
      total,
      page,
      pageSize,
      items: rows.map((row) => ({
        id: row.id,
        createdAt: row.createdAt,
        reason: row.reason,
        motif: row.motif,
        note: row.note,
        reference: row.reference,
        delta: row.delta,
        stockBefore: row.stockBefore,
        stockAfter: row.stockAfter,
        actor: row.actorId
          ? {
              id: row.actorId,
              name: actors.get(row.actorId) ?? 'Ancien compte',
            }
          : null,
        productId: row.variant.product.id,
        productName: row.variant.product.name,
        variantId: row.variantId,
        variantLabel: row.variant.label,
        sku: row.variant.sku,
        ...(role === 'ADMIN' ? { costPrice: formatMoney(row.costPrice) } : {}),
      })),
    };
  }

  /**
   * Valeur de tout le stock, en millimes (chaînes). Calculée par PostgreSQL en
   * décimal exact.
   */
  async value() {
    const [row] = await this.prisma.$queryRaw<
      { purchase: string; sale: string; withoutCost: number }[]
    >`
      SELECT
        (COALESCE(SUM(stock * "costPrice"), 0) * 1000)::bigint::text AS purchase,
        (COALESCE(SUM(stock * price), 0) * 1000)::bigint::text AS sale,
        count(*) FILTER (WHERE stock > 0 AND "costPrice" IS NULL)::int
          AS "withoutCost"
      FROM "ProductVariant"`;
    return {
      purchaseMillimes: row.purchase,
      saleMillimes: row.sale,
      /** Variantes en stock sans prix d'achat : non comptées à l'achat. */
      variantsWithoutCost: row.withoutCost,
    };
  }
}
