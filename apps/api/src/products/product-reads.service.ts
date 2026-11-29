import { Injectable, NotFoundException } from '@nestjs/common';
import { familyDefinitions } from '../attributes/definitions.js';
import type { AdminRole } from '../generated/prisma/client.js';
import { Prisma } from '../generated/prisma/client.js';
import { ImagesService } from '../media/images.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { formatMoney } from './money.js';
import type { ListProductsDto } from './products.dto.js';
import {
  availabilityStatus,
  normalizeSearch,
  stockStatus,
  variantLabel,
} from './rules.js';

type Values = Record<string, unknown>;

/** Le prix d'achat ne sort que pour ADMIN. */
export const seesCost = (role: AdminRole) => role === 'ADMIN';

const PAGE_SIZE = 25;

// Texte SQL figé : rien de ce qui est reçu n'y entre.
const SORT_SQL = {
  date: Prisma.sql`p."createdAt"`,
  name: Prisma.sql`p."searchText"`,
  price: Prisma.sql`(SELECT min(v.price) FROM "ProductVariant" v WHERE v."productId" = p.id)`,
  stock: Prisma.sql`(SELECT coalesce(sum(v.stock), 0) FROM "ProductVariant" v WHERE v."productId" = p.id)`,
};

function filters(query: ListProductsDto): Prisma.Sql {
  const where: Prisma.Sql[] = [Prisma.sql`TRUE`];
  if (query.search?.trim()) {
    const words = normalizeSearch(query.search).split(' ').filter(Boolean);
    if (!words.length) {
      where.push(Prisma.sql`FALSE`);
    }
    // Lettres et chiffres seulement : aucun joker de LIKE possible.
    for (const word of words) {
      where.push(Prisma.sql`p."searchText" LIKE ${`%${word}%`}`);
    }
  }
  if (query.status) {
    where.push(Prisma.sql`p.status = ${query.status}::"ProductStatus"`);
  }
  if (query.brandId) {
    where.push(Prisma.sql`p."brandId" = ${query.brandId}`);
  }
  if (query.importId) {
    where.push(Prisma.sql`p.id IN (
      SELECT unnest(j."productIds") FROM "ImportJob" j
      WHERE j.id = ${query.importId})`);
  }
  // Une catégorie couvre aussi ses sous-catégories.
  for (const [id, type] of [
    [query.familyId, 'FAMILY'],
    [query.techniqueId, 'TECHNIQUE'],
  ] as const) {
    if (id) {
      where.push(Prisma.sql`EXISTS (
        SELECT 1 FROM "ProductCategory" pc
        JOIN "Category" c ON c.id = pc."categoryId"
        WHERE pc."productId" = p.id AND c.type = ${type}::"CategoryType"
          AND (c.id = ${id} OR c."parentId" = ${id}))`);
    }
  }
  const variant = (condition: Prisma.Sql) => Prisma.sql`EXISTS (
    SELECT 1 FROM "ProductVariant" v
    WHERE v."productId" = p.id AND v."isActive" AND ${condition})`;
  // Un brouillon sans prix n'a pas de badge : il sort aussi de ces filtres.
  if (query.lowStock === 'true' || query.outOfStock === 'true') {
    where.push(Prisma.sql`(p.status <> 'DRAFT' OR EXISTS (
      SELECT 1 FROM "ProductVariant" v
      WHERE v."productId" = p.id AND v.price IS NOT NULL))`);
  }
  if (query.lowStock === 'true') {
    where.push(variant(Prisma.sql`v.stock <= v."lowStockThreshold"`));
  }
  if (query.outOfStock === 'true') {
    where.push(variant(Prisma.sql`v.stock = 0`));
  }
  return Prisma.join(where, ' AND ');
}

@Injectable()
export class ProductReadsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly images: ImagesService,
  ) {}

  /**
   * Nombre de requêtes constant : une pour compter, une pour choisir les
   * identifiants, puis une par table liée.
   */
  async list(query: ListProductsDto) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? PAGE_SIZE;
    const sort = query.sort ?? 'date';
    const order = query.order ?? (sort === 'date' ? 'desc' : 'asc');
    const where = filters(query);
    const direction = Prisma.raw(order === 'desc' ? 'DESC' : 'ASC');

    const [{ total }] = await this.prisma.$queryRaw<{ total: number }[]>`
      SELECT count(*)::int AS total FROM "Product" p WHERE ${where}`;
    const ids = (
      await this.prisma.$queryRaw<{ id: string }[]>`
        SELECT p.id FROM "Product" p WHERE ${where}
        ORDER BY ${SORT_SQL[sort]} ${direction} NULLS LAST, p.id
        LIMIT ${pageSize} OFFSET ${(page - 1) * pageSize}`
    ).map((row) => row.id);

    const rows = await this.prisma.product.findMany({
      where: { id: { in: ids } },
      include: {
        brand: { select: { id: true, name: true } },
        categories: {
          where: { category: { type: 'FAMILY' } },
          select: { category: { select: { id: true, name: true } } },
        },
        variants: {
          select: {
            price: true,
            stock: true,
            lowStockThreshold: true,
            isActive: true,
          },
        },
        images: { where: { position: 0 }, orderBy: { createdAt: 'asc' } },
      },
    });
    const byId = new Map(rows.map((row) => [row.id, row]));

    const items = ids.flatMap((id) => {
      const row = byId.get(id);
      if (!row) {
        return [];
      }
      const prices = row.variants
        .flatMap((variant) => (variant.price ? [variant.price] : []))
        .sort((a, b) => a.comparedTo(b));
      const image = row.images[0];
      return [
        {
          id: row.id,
          name: row.name,
          slug: row.slug,
          status: row.status,
          image: image
            ? { alt: image.alt, urls: this.images.urls(image.storageKey) }
            : null,
          brand: row.brand,
          family: row.categories[0]?.category ?? null,
          minPrice: formatMoney(prices[0] ?? null),
          maxPrice: formatMoney(prices.at(-1) ?? null),
          totalStock: row.variants.reduce((sum, v) => sum + v.stock, 0),
          // Brouillon sans aucun prix : pas de badge.
          stockStatus:
            row.status === 'DRAFT' && !prices.length
              ? null
              : stockStatus(row.variants),
          variantCount: row.variants.length,
          createdAt: row.createdAt,
          updatedAt: row.updatedAt,
        },
      ];
    });
    return { items, total, page, pageSize };
  }

  /** Fiche complète, avec les caractéristiques à remplir. */
  async detail(id: string, role: AdminRole) {
    const product = await this.prisma.product.findUnique({
      where: { id },
      include: {
        brand: { select: { id: true, name: true } },
        categories: {
          include: {
            category: {
              include: { parent: { select: { id: true, name: true } } },
            },
          },
        },
        variants: { orderBy: [{ position: 'asc' }, { createdAt: 'asc' }] },
        images: { orderBy: [{ position: 'asc' }, { createdAt: 'asc' }] },
      },
    });
    if (!product) {
      throw new NotFoundException('Produit introuvable.');
    }
    const categories = product.categories.map((link) => link.category);
    const family = categories.find((category) => category.type === 'FAMILY');
    const definitions = family
      ? await familyDefinitions(this.prisma, family.id)
      : [];

    return {
      id: product.id,
      name: product.name,
      slug: product.slug,
      shortDescription: product.shortDescription,
      description: product.description,
      status: product.status,
      brand: product.brand,
      family: family
        ? { id: family.id, name: family.name, parent: family.parent }
        : null,
      techniques: categories
        .filter((category) => category.type === 'TECHNIQUE')
        .sort((a, b) => a.position - b.position)
        .map(({ id, name }) => ({ id, name })),
      attributes: product.attributes as Values,
      definitions: {
        product: definitions.filter((entry) => entry.level === 'PRODUCT'),
        variant: definitions.filter((entry) => entry.level === 'VARIANT'),
      },
      variants: product.variants.map((variant) => ({
        id: variant.id,
        sku: variant.sku,
        ean: variant.ean,
        label: variantLabel(definitions, variant.attributes as Values),
        price: formatMoney(variant.price),
        compareAtPrice: formatMoney(variant.compareAtPrice),
        ...(seesCost(role)
          ? { costPrice: formatMoney(variant.costPrice) }
          : {}),
        stock: variant.stock,
        lowStockThreshold: variant.lowStockThreshold,
        availability: variant.availability,
        availabilityStatus: availabilityStatus(
          variant.stock,
          variant.availability,
        ),
        attributes: variant.attributes as Values,
        position: variant.position,
        isActive: variant.isActive,
      })),
      images: product.images.map((image) => ({
        id: image.id,
        alt: image.alt,
        position: image.position,
        width: image.width,
        height: image.height,
        urls: this.images.urls(image.storageKey),
      })),
      createdAt: product.createdAt,
      updatedAt: product.updatedAt,
    };
  }
}
