import { BESTSELLER_MIN_PRODUCTS } from '../bestsellers/bestsellers.service.js';
import { publicView, SettingsService } from '../settings/settings.service.js';
import { UniversesService } from '../universes/universes.service.js';
import {
  PUBLIC_FAMILY_SQL,
  publicCategory,
  publicFamily,
} from '../universes/visibility.js';
import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import { ImagesService } from '../media/images.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { reviewSummary } from '../reviews/review-summary.js';
import { PublicProductsQuery } from './public-catalog.dto.js';
import {
  money as price,
  productCard,
  publicStatus as status,
  bestStatus,
} from './card.js';

const variantSelect = {
  id: true,
  sku: true,
  label: true,
  attributes: true,
  price: true,
  compareAtPrice: true,
  stock: true,
  lowStockThreshold: true,
  availability: true,
  isActive: true,
  position: true,
} satisfies Prisma.ProductVariantSelect;
const cardInclude = {
  brand: { select: { name: true, slug: true, isActive: true } },
  categories: {
    where: { category: { type: 'FAMILY', isActive: true } },
    select: {
      category: {
        select: {
          name: true,
          slug: true,
          isActive: true,
          parent: { select: { name: true, slug: true, isActive: true } },
        },
      },
    },
  },
  variants: {
    where: { isActive: true, price: { not: null } },
    select: variantSelect,
  },
  images: {
    orderBy: [{ position: 'asc' as const }, { createdAt: 'asc' as const }],
    take: 1,
    select: { storageKey: true, alt: true, width: true, height: true },
  },
} satisfies Prisma.ProductInclude;
type PublicProduct = Prisma.ProductGetPayload<{ include: typeof cardInclude }>;
@Injectable()
export class PublicCatalogService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly images: ImagesService,
    private readonly settings: SettingsService,
    private readonly universes: UniversesService,
  ) {}

  private card(row: PublicProduct) {
    return productCard(this.images, row);
  }

  /**
   * Tout l'accueil en une requête : bannière, univers, nouveautés,
   * promotions, meilleures ventes, marques, réseaux sociaux.
   */
  async home() {
    const [row, hero, universes, brands, products, promos, bestCount, best] =
      await Promise.all([
        this.settings.row(),
        this.prisma.heroImage.findMany({
          orderBy: { slot: 'asc' },
          select: { imageKey: true },
        }),
        this.universes.publicList(),
        this.prisma.brand.findMany({
          where: { isActive: true },
          orderBy: [{ position: 'asc' }, { name: 'asc' }],
          select: { name: true, slug: true, logoKey: true },
        }),
        this.prisma.product.findMany({
          where: this.publicWhere(),
          orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
          take: 12,
          include: cardInclude,
        }),
        this.prisma.product.findMany({
          where: {
            ...this.publicWhere(),
            variants: {
              some: {
                isActive: true,
                price: { not: null },
                compareAtPrice: { not: null },
              },
            },
          },
          orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
          take: 48,
          include: cardInclude,
        }),
        // Les règles de visibilité s'appliquent à la lecture : un produit
        // dépublié depuis le dernier calcul ne s'affiche pas.
        this.prisma.productBestseller.count({
          where: { product: this.publicWhere() },
        }),
        this.prisma.productBestseller.findMany({
          where: { product: this.publicWhere() },
          orderBy: [{ units: 'desc' }, { productId: 'asc' }],
          take: 12,
          include: { product: { include: cardInclude } },
        }),
      ]);
    const { banner, social } = publicView(row);
    return {
      // Photos de la bannière, dans l'ordre (aucune : la bannière en dégradé).
      hero: hero.map((entry) => this.images.publicUrls(entry.imageKey)),
      banner,
      social,
      universes: universes.map((universe) => ({
        name: universe.name,
        slug: universe.slug,
        image: universe.image,
        productCount: universe.productCount,
      })),
      brands: brands.map((b) => ({
        name: b.name,
        slug: b.slug,
        logo: b.logoKey ? this.images.publicUrls(b.logoKey) : null,
      })),
      newProducts: products.map((p) => this.card(p)),
      promotions: promos
        .filter((p) =>
          p.variants.some(
            (v) =>
              v.compareAtPrice &&
              v.price &&
              v.compareAtPrice.greaterThan(v.price),
          ),
        )
        .slice(0, 12)
        .map((p) => this.card(p)),
      // Trop peu de ventes : la section est masquée.
      bestsellers:
        bestCount >= BESTSELLER_MIN_PRODUCTS
          ? best.map((entry) => this.card(entry.product))
          : [],
    };
  }

  /**
   * Le plan du site : seulement les adresses publiques (produits visibles,
   * catégories et marques actives), avec leur date de dernière modification.
   */
  async sitemap() {
    const MAX = 50_000;
    const [products, categories, brands, universes] = await Promise.all([
      this.prisma.product.findMany({
        where: this.publicWhere(),
        orderBy: { slug: 'asc' },
        take: MAX,
        select: {
          slug: true,
          updatedAt: true,
          // Un prix modifié change la fiche : la date suit les variantes.
          variants: {
            where: { isActive: true, price: { not: null } },
            select: { updatedAt: true },
          },
        },
      }),
      this.prisma.category.findMany({
        where: publicCategory,
        orderBy: { slug: 'asc' },
        take: MAX,
        select: { slug: true, updatedAt: true },
      }),
      this.prisma.brand.findMany({
        where: { isActive: true },
        orderBy: { slug: 'asc' },
        take: MAX,
        select: { slug: true, updatedAt: true },
      }),
      this.prisma.universe.findMany({
        where: { isActive: true },
        orderBy: { slug: 'asc' },
        select: { slug: true, updatedAt: true },
      }),
    ]);
    return {
      products: products.map((product) => ({
        slug: product.slug,
        updatedAt: new Date(
          Math.max(
            product.updatedAt.getTime(),
            ...product.variants.map((variant) => variant.updatedAt.getTime()),
          ),
        ),
      })),
      categories,
      brands,
      universes,
    };
  }

  /**
   * « Souvent achetés ensemble » pour une fiche (un produit) ou un panier
   * (plusieurs). D'abord les co-achats calculés chaque nuit, puis, s'il en
   * manque, des produits de la même famille, puis de la même technique.
   * Seulement des produits publiés et en stock, jamais ceux déjà demandés.
   * `variantId` n'est donné que si l'article n'a qu'une déclinaison : le
   * bouton d'ajout direct n'a alors rien à demander.
   */
  async associated(slugs: string[], limit: number) {
    const sources = await this.prisma.product.findMany({
      where: { slug: { in: slugs }, ...this.publicWhere() },
      select: {
        id: true,
        categories: {
          select: { categoryId: true, category: { select: { type: true } } },
        },
      },
    });
    if (sources.length === 0) {
      return { items: [] };
    }
    const exclude = new Set(sources.map((source) => source.id));
    const picked: string[] = [];
    const fetchCards = async (ids: string[]) => {
      const rows = await this.prisma.product.findMany({
        where: { id: { in: ids }, ...this.publicWhere() },
        include: cardInclude,
      });
      const byId = new Map(rows.map((row) => [row.id, row]));
      return ids.flatMap((id) => {
        const row = byId.get(id);
        if (!row) return [];
        const card = this.card(row);
        if (card.stockStatus === 'OUT_OF_STOCK') return [];
        const single =
          row.variants.length === 1 &&
          status(row.variants[0]) !== 'OUT_OF_STOCK'
            ? row.variants[0].id
            : null;
        return [{ ...card, variantId: single }];
      });
    };

    // 1. Les co-achats, du plus fréquent au moins fréquent.
    const rows = await this.prisma.productAssociation.groupBy({
      by: ['relatedProductId'],
      where: {
        productId: { in: [...exclude] },
        relatedProductId: { notIn: [...exclude] },
      },
      _sum: { score: true },
      orderBy: { _sum: { score: 'desc' } },
      take: limit * 3,
    });
    const items: Awaited<ReturnType<typeof fetchCards>> = [];
    const take = async (ids: string[]) => {
      const fresh = ids.filter(
        (id) => !exclude.has(id) && !picked.includes(id),
      );
      for (const card of await fetchCards(fresh)) {
        if (items.length >= limit) return;
        items.push(card);
      }
      picked.push(...fresh);
    };
    await take(rows.map((row) => row.relatedProductId));

    // 2. À défaut, la même famille, puis la même technique.
    for (const type of ['FAMILY', 'TECHNIQUE'] as const) {
      if (items.length >= limit) break;
      const categoryIds = [
        ...new Set(
          sources.flatMap((source) =>
            source.categories
              .filter((link) => link.category.type === type)
              .map((link) => link.categoryId),
          ),
        ),
      ];
      if (categoryIds.length === 0) continue;
      const similar = await this.prisma.product.findMany({
        // AND : « publicWhere » pose déjà sa propre clause « categories ».
        where: {
          AND: [
            this.publicWhere(),
            { id: { notIn: [...exclude, ...picked] } },
            { categories: { some: { categoryId: { in: categoryIds } } } },
          ],
        },
        orderBy: { createdAt: 'desc' },
        take: limit * 3,
        select: { id: true },
      });
      await take(similar.map((product) => product.id));
    }
    return { items };
  }

  private publicWhere(): Prisma.ProductWhereInput {
    return {
      status: 'ACTIVE',
      variants: { some: { isActive: true, price: { not: null } } },
      OR: [{ brandId: null }, { brand: { isActive: true } }],
      categories: { some: { category: publicFamily } },
    };
  }

  async category(slug: string) {
    const category = await this.prisma.category.findFirst({
      where: { slug, ...publicCategory },
      select: {
        universe: { select: { name: true, slug: true } },
        type: true,
        name: true,
        slug: true,
        intro: true,
        imageKey: true,
        parent: {
          select: {
            type: true,
            name: true,
            slug: true,
            isActive: true,
            universe: { select: { name: true, slug: true } },
          },
        },
        children: {
          where: { isActive: true },
          orderBy: [{ position: 'asc' }, { name: 'asc' }],
          select: {
            type: true,
            name: true,
            slug: true,
            intro: true,
            imageKey: true,
          },
        },
      },
    });
    if (!category) throw new NotFoundException('Catégorie introuvable.');
    const family = category.type === 'FAMILY' ? category : category.parent;
    const definitions = family
      ? await this.prisma.attributeDefinition.findMany({
          where: {
            filterable: true,
            category: {
              OR: [{ slug: family.slug }, { parent: { slug: family.slug } }],
            },
          },
          orderBy: [{ position: 'asc' }, { createdAt: 'asc' }],
          select: {
            key: true,
            label: true,
            type: true,
            unit: true,
            decimals: true,
            options: true,
          },
        })
      : [];
    return {
      name: category.name,
      slug: category.slug,
      type: category.type,
      intro: category.intro,
      image: category.imageKey
        ? this.images.publicUrls(category.imageKey)
        : null,
      // Univers de la famille (celui du parent pour une sous-famille).
      universe: category.universe ?? category.parent?.universe ?? null,
      breadcrumbs: category.parent?.isActive
        ? [
            { name: category.parent.name, slug: category.parent.slug },
            { name: category.name, slug: category.slug },
          ]
        : [{ name: category.name, slug: category.slug }],
      children: category.children.map((c) => ({
        name: c.name,
        slug: c.slug,
        image: c.imageKey ? this.images.publicUrls(c.imageKey) : null,
      })),
      filters: definitions,
    };
  }

  async products(query: PublicProductsQuery) {
    const page = query.page ?? 1,
      limit = query.limit ?? 24;
    const clauses: Prisma.Sql[] = [
      Prisma.sql`p.status = 'ACTIVE'`,
      Prisma.sql`EXISTS (SELECT 1 FROM "ProductVariant" v WHERE v."productId" = p.id AND v."isActive" AND v.price IS NOT NULL)`,
      Prisma.sql`EXISTS (SELECT 1 FROM "ProductCategory" pc JOIN "Category" f ON f.id = pc."categoryId" WHERE pc."productId" = p.id AND ${Prisma.raw(PUBLIC_FAMILY_SQL('f'))})`,
      Prisma.sql`(p."brandId" IS NULL OR EXISTS (SELECT 1 FROM "Brand" b WHERE b.id = p."brandId" AND b."isActive"))`,
    ];
    if (query.brand?.length)
      clauses.push(
        Prisma.sql`EXISTS (SELECT 1 FROM "Brand" b WHERE b.id = p."brandId" AND b."isActive" AND b.slug = ANY(${query.brand}::text[]))`,
      );
    if (query.universe) {
      const universe = await this.prisma.universe.findFirst({
        where: { slug: query.universe, isActive: true },
        select: { id: true },
      });
      if (!universe) throw new NotFoundException('Univers introuvable.');
      // Familles de premier niveau de l'univers, ou sous-familles de celles-ci.
      clauses.push(
        Prisma.sql`EXISTS (SELECT 1 FROM "ProductCategory" pc JOIN "Category" c ON c.id = pc."categoryId" LEFT JOIN "Category" par ON par.id = c."parentId" WHERE pc."productId" = p.id AND c.type = 'FAMILY' AND (c."universeId" = ${universe.id} OR par."universeId" = ${universe.id}))`,
      );
    }
    if (query.category) {
      const category = await this.prisma.category.findFirst({
        where: { slug: query.category, isActive: true },
        select: {
          id: true,
          children: { where: { isActive: true }, select: { id: true } },
        },
      });
      if (!category) throw new NotFoundException('Catégorie introuvable.');
      clauses.push(
        Prisma.sql`EXISTS (SELECT 1 FROM "ProductCategory" pc JOIN "Category" c ON c.id = pc."categoryId" WHERE pc."productId" = p.id AND c."isActive" AND c.id = ANY(${[category.id, ...category.children.map((c) => c.id)]}::text[]))`,
      );
    }
    const promo = Prisma.sql`EXISTS (SELECT 1 FROM "ProductVariant" v WHERE v."productId" = p.id AND v."isActive" AND v.price IS NOT NULL AND v."compareAtPrice" > v.price)`;
    const inStock = Prisma.sql`EXISTS (SELECT 1 FROM "ProductVariant" v WHERE v."productId" = p.id AND v."isActive" AND v.price IS NOT NULL AND v.stock > 0)`;
    if (query.promo === 'true') clauses.push(promo);
    if (query.promo === 'false') clauses.push(Prisma.sql`NOT (${promo})`);
    if (query.inStock === 'true') clauses.push(inStock);
    if (query.inStock === 'false') clauses.push(Prisma.sql`NOT (${inStock})`);
    const where = Prisma.join(clauses, ' AND ');
    const ordering =
      query.sort === 'price_asc'
        ? Prisma.sql`(SELECT min(v.price) FROM "ProductVariant" v WHERE v."productId" = p.id AND v."isActive" AND v.price IS NOT NULL) ASC`
        : query.sort === 'price_desc'
          ? Prisma.sql`(SELECT min(v.price) FROM "ProductVariant" v WHERE v."productId" = p.id AND v."isActive" AND v.price IS NOT NULL) DESC`
          : query.sort === 'name'
            ? Prisma.sql`p.name ASC`
            : Prisma.sql`p."createdAt" DESC`;
    const [countRows, idRows] = await Promise.all([
      this.prisma.$queryRaw<
        { total: number }[]
      >`SELECT count(*)::int AS total FROM "Product" p WHERE ${where}`,
      this.prisma.$queryRaw<
        { id: string }[]
      >`SELECT p.id FROM "Product" p WHERE ${where} ORDER BY ${ordering}, p.id ASC LIMIT ${limit} OFFSET ${(page - 1) * limit}`,
    ]);
    const ids = idRows.map((row) => row.id);
    const rows = ids.length
      ? await this.prisma.product.findMany({
          where: { id: { in: ids } },
          include: cardInclude,
        })
      : [];
    const byId = new Map(rows.map((row) => [row.id, row]));
    const items = ids.flatMap((id) => {
      const row = byId.get(id);
      return row ? [this.card(row)] : [];
    });
    const total = countRows[0]?.total ?? 0;
    return { items, total, page, limit };
  }

  async product(slug: string) {
    const p = await this.prisma.product.findFirst({
      where: { slug, ...this.publicWhere() },
      select: {
        id: true,
        name: true,
        slug: true,
        shortDescription: true,
        description: true,
        attributes: true,
        reviewsCount: true,
        reviewsSum: true,
        brand: { select: { name: true, slug: true, isActive: true } },
        categories: {
          where: { category: { isActive: true } },
          select: {
            category: {
              select: {
                type: true,
                name: true,
                slug: true,
                isActive: true,
                universe: {
                  select: { name: true, slug: true, isActive: true },
                },
                parent: {
                  select: {
                    name: true,
                    slug: true,
                    isActive: true,
                    universe: {
                      select: { name: true, slug: true, isActive: true },
                    },
                  },
                },
              },
            },
          },
        },
        images: {
          orderBy: [{ position: 'asc' }, { createdAt: 'asc' }],
          select: { storageKey: true, alt: true, width: true, height: true },
        },
        variants: {
          where: { isActive: true, price: { not: null } },
          orderBy: [{ position: 'asc' }, { createdAt: 'asc' }],
          select: variantSelect,
        },
      },
    });
    if (!p) throw new NotFoundException('Produit introuvable.');
    const family = p.categories
      .map((c) => c.category)
      .find((c) => c.type === 'FAMILY');
    const definitions = family
      ? await this.prisma.attributeDefinition.findMany({
          where: {
            // Les caractéristiques de la famille et celles de sa famille
            // parente (« Couleur » de Leurres pour une turlutte).
            category: {
              slug: {
                in: [
                  family.slug,
                  ...(family.parent ? [family.parent.slug] : []),
                ],
              },
            },
          },
          orderBy: [{ position: 'asc' }, { createdAt: 'asc' }],
          select: {
            key: true,
            label: true,
            type: true,
            unit: true,
            decimals: true,
            level: true,
            options: true,
          },
        })
      : [];
    const formatted = (values: Prisma.JsonValue, level: string) =>
      definitions
        .filter(
          (d) =>
            d.level === level &&
            values &&
            typeof values === 'object' &&
            !Array.isArray(values) &&
            Object.hasOwn(values, d.key),
        )
        .map((d) => {
          const value = (values as Record<string, unknown>)[d.key];
          const option = (id: unknown) =>
            (Array.isArray(d.options)
              ? (d.options as { id: string; label: string }[])
              : []
            ).find((o) => o.id === id)?.label ?? String(id);
          const displayOne = (entry: unknown) =>
            d.type === 'NUMBER'
              ? `${Number(entry).toFixed(d.decimals).replace('.', ',')}${d.unit ? ` ${d.unit}` : ''}`
              : d.type === 'BOOLEAN'
                ? entry
                  ? 'Oui'
                  : 'Non'
                : d.type === 'SELECT' || d.type === 'MULTISELECT'
                  ? option(entry)
                  : String(entry);
          const display = Array.isArray(value)
            ? value.map(displayOne).join(', ')
            : displayOne(value);
          return { label: d.label, value: display };
        });
    const variants = p.variants;
    const axes = definitions
      .filter((definition) => definition.level === 'VARIANT')
      .flatMap((definition) => {
        const present: unknown[] = [];
        for (const variant of variants) {
          const attributes = variant.attributes;
          if (
            !attributes ||
            typeof attributes !== 'object' ||
            Array.isArray(attributes)
          )
            continue;
          if (!Object.hasOwn(attributes, definition.key)) continue;
          const raw = (attributes as Record<string, unknown>)[definition.key];
          for (const value of Array.isArray(raw) ? raw : [raw]) {
            if (value === null || value === undefined) continue;
            if (!present.some((candidate) => Object.is(candidate, value)))
              present.push(value);
          }
        }
        if (present.length === 0) return [];
        if (definition.type === 'NUMBER') {
          present.sort((a, b) => Number(a) - Number(b));
        } else if (
          definition.type === 'SELECT' ||
          definition.type === 'MULTISELECT'
        ) {
          const options = Array.isArray(definition.options)
            ? (definition.options as { id: string; label: string }[])
            : [];
          const ordered: unknown[] = options
            .map((option) => present.find((value) => value === option.id))
            .filter((value) => value !== undefined);
          for (const value of present) {
            if (!ordered.some((candidate) => Object.is(candidate, value)))
              ordered.push(value);
          }
          present.splice(0, present.length, ...ordered);
        }
        const optionLabel = (value: unknown) => {
          if (definition.type === 'NUMBER') {
            return `${Number(value).toFixed(definition.decimals).replace('.', ',')}${definition.unit ? ` ${definition.unit}` : ''}`;
          }
          if (definition.type === 'BOOLEAN') return value ? 'Oui' : 'Non';
          if (
            definition.type === 'SELECT' ||
            definition.type === 'MULTISELECT'
          ) {
            const options = Array.isArray(definition.options)
              ? (definition.options as { id: string; label: string }[])
              : [];
            return (
              options.find((option) => option.id === value)?.label ??
              String(value)
            );
          }
          return String(value);
        };
        return [
          {
            key: definition.key,
            label: definition.label,
            options: present.map((value) => ({
              value,
              label: optionLabel(value),
            })),
          },
        ];
      });
    const cheapest = [...variants].sort((a, b) =>
      a.price!.comparedTo(b.price!),
    )[0]!;
    const overall = bestStatus(variants);
    const title = [
      p.name,
      p.brand?.isActive ? p.brand.name : null,
      family?.name,
    ]
      .filter(Boolean)
      .join(' · ');
    const seoDescription = (p.shortDescription || p.description || title).slice(
      0,
      160,
    );
    return {
      id: p.id,
      name: p.name,
      slug: p.slug,
      shortDescription: p.shortDescription,
      description: p.description,
      brand: p.brand?.isActive
        ? { name: p.brand.name, slug: p.brand.slug }
        : null,
      family: family
        ? {
            name: family.name,
            slug: family.slug,
            parents: family.parent?.isActive
              ? [{ name: family.parent.name, slug: family.parent.slug }]
              : [],
            // Univers de la famille (celui du parent pour une sous-famille).
            universe: (() => {
              const universe = family.universe ?? family.parent?.universe;
              return universe?.isActive
                ? { name: universe.name, slug: universe.slug }
                : null;
            })(),
          }
        : null,
      techniques: p.categories
        .map((c) => c.category)
        .filter((c) => c.type === 'TECHNIQUE')
        .map((c) => ({ name: c.name, slug: c.slug })),
      images: p.images.map((i) => ({
        urls: this.images.publicUrls(i.storageKey),
        alt: i.alt,
        width: i.width,
        height: i.height,
      })),
      attributes: formatted(p.attributes, 'PRODUCT'),
      axes,
      variants: variants.map((v) => ({
        id: v.id,
        sku: v.sku,
        label: v.label,
        attributes: v.attributes,
        attributesFormatted: formatted(v.attributes, 'VARIANT'),
        price: price(v.price),
        compareAtPrice: price(v.compareAtPrice),
        stockStatus: status(v),
      })),
      price: price(cheapest.price),
      priceMax: price(
        [...variants].sort((a, b) => a.price!.comparedTo(b.price!)).at(-1)!
          .price,
      ),
      stockStatus: overall,
      seo: { title, description: seoDescription },
      reviews: await reviewSummary(this.prisma, {
        id: p.id,
        reviewsCount: p.reviewsCount,
        reviewsSum: p.reviewsSum,
      }),
    };
  }
}
