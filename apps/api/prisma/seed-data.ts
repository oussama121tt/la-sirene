// Catégories réelles de la boutique et produits de démonstration.
// Idempotent : on peut le relancer sans créer de doublons.
import {
  CategoryType,
  ProductStatus,
  type PrismaClient,
} from '../src/generated/prisma/client.js';
import { slugify } from '../src/categories/slugify.js';

/** Dans l'ordre d'affichage. */
export const CATEGORY_NAMES = {
  [CategoryType.TECHNIQUE]: [
    'Surfcasting',
    'Spinning',
    'Jigging',
    'Pêche en bateau',
    "Pêche à l'anglaise",
    'Pêche au flotteur (bolognaise)',
    'Chasse sous-marine',
  ],
  [CategoryType.FAMILY]: [
    'Cannes',
    'Moulinets',
    'Fils et tresses',
    'Leurres',
    'Hameçons et montages',
    'Plombs et accessoires de montage',
    'Accessoires',
    'Bagagerie et rangement',
    'Vêtements et chaussures',
    'Fusils de chasse sous-marine',
    'Combinaisons et néoprène',
    'Palmes, masques et tubas',
    'Camping et loisirs',
  ],
};

const brands = [
  { slug: 'demo-marine', name: 'Démo Marine' },
  { slug: 'demo-rivage', name: 'Démo Rivage' },
];

// Chaque produit : une technique et une famille.
const products = [
  {
    slug: 'canne-surfcasting-demo-420',
    name: 'Canne surfcasting Démo 4,20 m',
    brand: 'demo-marine',
    categories: ['surfcasting', 'cannes'],
    attributes: { longueur_m: 4.2, puissance_g: '100-200' },
    variants: [
      { sku: 'DEMO-CS-420', label: '4,20 m', price: '189.900', stock: 8 },
      { sku: 'DEMO-CS-450', label: '4,50 m', price: '209.500', stock: 2 },
    ],
  },
  {
    slug: 'canne-spinning-demo-240',
    name: 'Canne spinning Démo 2,40 m',
    brand: 'demo-rivage',
    categories: ['spinning', 'cannes'],
    attributes: { longueur_m: 2.4, puissance_g: '10-30' },
    variants: [
      { sku: 'DEMO-CSP-240', label: '2,40 m', price: '129.000', stock: 5 },
    ],
  },
  {
    slug: 'moulinet-demo-mer',
    name: 'Moulinet Démo Mer',
    brand: 'demo-marine',
    categories: ['surfcasting', 'moulinets'],
    attributes: { roulements: 6 },
    variants: [
      { sku: 'DEMO-MM-4000', label: 'Taille 4000', price: '99.750', stock: 12 },
      { sku: 'DEMO-MM-6000', label: 'Taille 6000', price: '119.250', stock: 0 },
    ],
  },
];

export async function seed(prisma: PrismaClient) {
  for (const [type, names] of Object.entries(CATEGORY_NAMES)) {
    for (const [position, name] of names.entries()) {
      const data = { name, type: type as CategoryType, position };
      const slug = slugify(name);
      await prisma.category.upsert({
        where: { slug },
        // L'ordre et le nom de la liste font foi ; l'état actif et le texte
        // saisis dans l'admin sont conservés.
        update: data,
        create: { ...data, slug },
      });
    }
  }

  for (const brand of brands) {
    await prisma.brand.upsert({
      where: { slug: brand.slug },
      update: {},
      create: brand,
    });
  }

  for (const product of products) {
    const { id: productId } = await prisma.product.upsert({
      where: { slug: product.slug },
      update: {},
      create: {
        slug: product.slug,
        name: product.name,
        attributes: product.attributes,
        status: ProductStatus.ACTIVE,
        brand: { connect: { slug: product.brand } },
      },
    });

    // Rattachements exacts, y compris sur une base déjà remplie.
    const categories = await prisma.category.findMany({
      where: { slug: { in: product.categories } },
      select: { id: true },
    });
    const categoryIds = categories.map((category) => category.id);
    await prisma.productCategory.deleteMany({
      where: { productId, categoryId: { notIn: categoryIds } },
    });
    await prisma.productCategory.createMany({
      data: categoryIds.map((categoryId) => ({ productId, categoryId })),
      skipDuplicates: true,
    });

    for (const variant of product.variants) {
      await prisma.productVariant.upsert({
        where: { sku: variant.sku },
        update: {},
        create: {
          ...variant,
          productId,
          // Le stock initial est tracé comme un mouvement d'import.
          stockMovements: variant.stock
            ? { create: { quantity: variant.stock, reason: 'IMPORT' } }
            : undefined,
        },
      });
    }
  }
}
