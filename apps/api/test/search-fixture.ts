// Petit catalogue pour les tests de recherche.
import type { PrismaService } from '../src/prisma/prisma.service.js';
import type { Prisma } from '../src/generated/prisma/client.js';
import { resetCatalog } from './catalog-reset.js';

interface VariantInput {
  sku: string;
  price: string;
  stock?: number;
  compareAtPrice?: string;
  attributes?: Record<string, string | number | boolean>;
}

interface ProductInput {
  slug: string;
  name: string;
  family: string;
  brand?: string;
  techniques?: string[];
  status?: 'ACTIVE' | 'DRAFT' | 'ARCHIVED';
  attributes?: Record<string, string | number | boolean>;
  /** Ancienneté : plus grand = plus récent. */
  age: number;
  variants: VariantInput[];
}

export async function createProduct(
  prisma: PrismaService,
  input: ProductInput,
) {
  const categories = await prisma.category.findMany({
    where: { slug: { in: [input.family, ...(input.techniques ?? [])] } },
  });
  const brand = input.brand
    ? await prisma.brand.findUniqueOrThrow({ where: { slug: input.brand } })
    : null;
  return prisma.product.create({
    data: {
      slug: input.slug,
      name: input.name,
      status: input.status ?? 'ACTIVE',
      brandId: brand?.id,
      attributes: input.attributes ?? {},
      createdAt: new Date(Date.UTC(2026, 0, 1 + input.age)),
      categories: { create: categories.map(({ id }) => ({ categoryId: id })) },
      variants: {
        create: input.variants.map((variant, position) => ({
          sku: variant.sku,
          label: variant.sku,
          price: variant.price,
          compareAtPrice: variant.compareAtPrice,
          stock: variant.stock ?? 8,
          lowStockThreshold: 3,
          attributes: variant.attributes ?? {},
          position,
        })),
      },
    },
  });
}

export async function seedSearchCatalog(prisma: PrismaService) {
  await resetCatalog(prisma);
  await prisma.searchOutbox.deleteMany();

  const category = (
    slug: string,
    name: string,
    extra: Partial<Prisma.CategoryUncheckedCreateInput> = {},
  ) =>
    prisma.category.create({
      data: { slug, name, type: 'FAMILY', ...extra },
    });
  const leurres = await category('leurres', 'Leurres', { position: 0 });
  const turluttes = await category('turluttes', 'Turluttes', {
    parentId: leurres.id,
  });
  await category('jigs', 'Jigs', { parentId: leurres.id, position: 1 });
  const hamecons = await category('hamecons', 'Hameçons et montages', {
    position: 1,
  });
  await category('moulinets', 'Moulinets', { position: 2 });
  await category('cachee', 'Famille cachée', { isActive: false });
  await category('spinning', 'Spinning', { type: 'TECHNIQUE' });
  await category('egging', 'Egging (calamar)', {
    type: 'TECHNIQUE',
    position: 1,
  });

  for (const [slug, name, isActive] of [
    ['akami', 'Akami', true],
    ['dtd', 'DTD', true],
    ['fermee', 'Fermée', false],
  ] as const) {
    await prisma.brand.create({ data: { slug, name, isActive } });
  }

  const define = (
    categoryId: string,
    key: string,
    label: string,
    type: 'NUMBER' | 'TEXT' | 'SELECT' | 'BOOLEAN',
    extra: Partial<Prisma.AttributeDefinitionUncheckedCreateInput> = {},
  ) =>
    prisma.attributeDefinition.create({
      data: {
        categoryId,
        key,
        label,
        type,
        level: 'VARIANT',
        filterable: true,
        ...extra,
      },
    });
  await define(leurres.id, 'couleur', 'Couleur', 'TEXT');
  await define(leurres.id, 'nage', 'Nage', 'SELECT', {
    level: 'PRODUCT',
    options: [
      { id: 'coulant', label: 'Coulant' },
      { id: 'flottant', label: 'Flottant' },
    ],
  });
  await define(leurres.id, 'phospho', 'Phosphorescent', 'BOOLEAN');
  // La même clé « taille » : nombre ici, texte pour les hameçons.
  await define(turluttes.id, 'taille', 'Taille', 'NUMBER', { decimals: 1 });
  await define(hamecons.id, 'taille', 'Taille', 'TEXT');

  await createProduct(prisma, {
    slug: 'turlutte-akami',
    name: 'Turlutte Akami',
    family: 'turluttes',
    brand: 'akami',
    techniques: ['egging'],
    attributes: { nage: 'coulant' },
    age: 1,
    variants: [
      {
        sku: 'DEMO-TUR-0001-1',
        price: '19.900',
        compareAtPrice: '24.900',
        stock: 3,
        attributes: { taille: 2.5, couleur: 'Rose', phospho: true },
      },
      {
        sku: 'DEMO-TUR-0001-2',
        price: '21.900',
        attributes: { taille: 3, couleur: 'Orange' },
      },
    ],
  });
  // Tailles 2 et 3,5 : aucune n'est entre 2,5 et 3.
  await createProduct(prisma, {
    slug: 'turlutte-dtd',
    name: 'Turlutte DTD',
    family: 'turluttes',
    brand: 'dtd',
    techniques: ['egging'],
    attributes: { nage: 'flottant' },
    age: 2,
    variants: [
      {
        sku: 'DTD-1',
        price: '25.000',
        stock: 0,
        attributes: { taille: 2, couleur: 'Rose' },
      },
      {
        sku: 'DTD-2',
        price: '26.000',
        stock: 0,
        attributes: { taille: 3.5, couleur: 'Vert "fluo"' },
      },
    ],
  });
  await createProduct(prisma, {
    slug: 'jig-akami',
    name: 'Jig Akami',
    family: 'jigs',
    brand: 'akami',
    techniques: ['spinning'],
    age: 3,
    variants: [
      { sku: 'JIG-1', price: '30.000', attributes: { couleur: 'Argent' } },
    ],
  });
  await createProduct(prisma, {
    slug: 'hamecons-akami',
    name: 'Hameçons Akami',
    family: 'hamecons',
    brand: 'akami',
    age: 4,
    variants: [
      { sku: 'HAM-1', price: '8.500', attributes: { taille: '1/0' } },
      { sku: 'HAM-2', price: '9.000', attributes: { taille: '3' } },
    ],
  });
  await createProduct(prisma, {
    slug: 'moulinet-sans-marque',
    name: 'Moulinet Surf',
    family: 'moulinets',
    age: 5,
    variants: [{ sku: 'MOU-1', price: '99.900' }],
  });
  const hidden: [string, Partial<ProductInput>][] = [
    ['brouillon', { status: 'DRAFT' }],
    ['archive', { status: 'ARCHIVED' }],
    ['marque-fermee', { brand: 'fermee' }],
    ['famille-cachee', { family: 'cachee' }],
  ];
  for (const [slug, extra] of hidden) {
    await createProduct(prisma, {
      slug: `turlutte-${slug}`,
      name: `Turlutte ${slug}`,
      family: 'turluttes',
      brand: 'akami',
      age: 6,
      variants: [{ sku: `CACHE-${slug.toUpperCase()}`, price: '1.000' }],
      ...extra,
    });
  }
}
