import { publicFamily } from '../universes/visibility.js';
// Un document de l'index par produit visible dans la boutique.
import type { Prisma } from '../generated/prisma/client.js';
import type { ImagesService } from '../media/images.service.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import {
  productCard,
  publicStatus,
  type ProductCard,
} from '../public-catalog/card.js';

export type AttributeFacetValue = string[] | number[] | boolean;

export interface SearchDocument {
  id: string;
  slug: string;
  name: string;
  brand: { name: string; slug: string } | null;
  universe: { name: string; slug: string } | null;
  family: { name: string; slug: string; parents: string[] };
  techniques: { name: string; slug: string }[];
  shortDescription: string;
  skus: string[];
  /** En millimes entiers. */
  priceMin: number;
  priceMax: number;
  promo: boolean;
  stockStatus: ProductCard['stockStatus'];
  inStock: boolean;
  createdAt: string;
  card: ProductCard;
  [key: `attr_${string}`]: AttributeFacetValue;
}

/** Publié, vendable, famille et marque actives. */
const VISIBLE = {
  status: 'ACTIVE',
  OR: [{ brandId: null }, { brand: { isActive: true } }],
  categories: {
    some: {
      category: publicFamily,
    },
  },
  variants: { some: { isActive: true, price: { not: null } } },
} satisfies Prisma.ProductWhereInput;

/** L'univers d'une famille : le sien, ou celui de son parent. */
const familyUniverse = (category: {
  universe: { name: string; slug: string; isActive: boolean } | null;
  parent: {
    universe: { name: string; slug: string; isActive: boolean } | null;
  } | null;
}) => category.universe ?? category.parent?.universe ?? null;

const millimes = (value: Prisma.Decimal) => value.times(1000).toNumber();

const listOf = (value: unknown): unknown[] =>
  Array.isArray(value)
    ? value
    : value === undefined || value === null
      ? []
      : [value];

export async function buildDocuments(
  prisma: PrismaService,
  images: ImagesService,
  ids: string[],
): Promise<SearchDocument[]> {
  if (!ids.length) {
    return [];
  }
  const products = await prisma.product.findMany({
    where: { id: { in: ids }, ...VISIBLE },
    include: {
      brand: { select: { name: true, slug: true, isActive: true } },
      categories: {
        include: {
          category: {
            include: {
              universe: { select: { name: true, slug: true, isActive: true } },
              parent: {
                select: {
                  name: true,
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
      variants: {
        where: { isActive: true, price: { not: null } },
        orderBy: [{ position: 'asc' }, { createdAt: 'asc' }],
      },
      images: {
        orderBy: [{ position: 'asc' }, { createdAt: 'asc' }],
        take: 1,
      },
    },
  });
  const definitions = await prisma.attributeDefinition.findMany({
    where: { filterable: true },
    orderBy: [{ position: 'asc' }, { createdAt: 'asc' }],
  });

  return products.flatMap((product) => {
    const linked = product.categories.map((link) => link.category);
    const family = linked.find(
      (category) =>
        category.type === 'FAMILY' &&
        category.isActive &&
        (!category.parent || category.parent.isActive) &&
        (familyUniverse(category)?.isActive ?? true),
    );
    if (!family) {
      return [];
    }
    const universe = familyUniverse(family);
    const prices = product.variants.map((variant) => millimes(variant.price!));
    const card = productCard(images, product);
    const document: SearchDocument = {
      id: product.id,
      slug: product.slug,
      name: product.name,
      brand: product.brand
        ? { name: product.brand.name, slug: product.brand.slug }
        : null,
      universe: universe ? { name: universe.name, slug: universe.slug } : null,
      family: {
        name: family.name,
        slug: family.slug,
        parents: family.parent ? [family.parent.name] : [],
      },
      techniques: linked
        .filter(
          (category) =>
            category.type === 'TECHNIQUE' &&
            category.isActive &&
            (!category.parent || category.parent.isActive),
        )
        .map(({ name, slug }) => ({ name, slug })),
      shortDescription: product.shortDescription ?? '',
      skus: product.variants.map((variant) => variant.sku),
      priceMin: Math.min(...prices),
      priceMax: Math.max(...prices),
      promo: product.variants.some(
        (variant) =>
          variant.compareAtPrice?.greaterThan(variant.price!) ?? false,
      ),
      stockStatus: card.stockStatus,
      inStock: product.variants
        .map(publicStatus)
        .some((status) => status === 'IN_STOCK' || status === 'LOW_STOCK'),
      createdAt: product.createdAt.toISOString(),
      card,
    };

    // Caractéristiques de la famille et de son parent.
    for (const definition of definitions) {
      if (
        definition.categoryId !== family.id &&
        definition.categoryId !== family.parentId
      ) {
        continue;
      }
      const values = [
        product.attributes,
        ...product.variants.map((variant) => variant.attributes),
      ].flatMap((attributes) =>
        listOf((attributes as Record<string, unknown>)[definition.key]),
      );
      if (!values.length) {
        continue;
      }
      const options = listOf(definition.options) as {
        id: string;
        label: string;
      }[];
      const key = `attr_${definition.key}` as const;
      switch (definition.type) {
        case 'BOOLEAN':
          document[key] = values.some((value) => value === true);
          break;
        case 'NUMBER':
          document[key] = [...new Set(values.map(Number))];
          break;
        case 'SELECT':
        case 'MULTISELECT':
          document[key] = [
            ...new Set(
              values.flatMap((value) => {
                const option = options.find((entry) => entry.id === value);
                return option ? [option.label] : [];
              }),
            ),
          ];
          break;
        default:
          document[key] = [...new Set(values.map(String))];
      }
    }
    return [document];
  });
}
