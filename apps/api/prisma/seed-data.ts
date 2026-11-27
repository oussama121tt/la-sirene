// Catégories réelles de la boutique et produits de démonstration.
// Idempotent : on peut le relancer sans créer de doublons.
import {
  CategoryType,
  ProductStatus,
  type PrismaClient,
} from '../src/generated/prisma/client.js';
import { slugify } from '../src/categories/slugify.js';
import { processImage } from '../src/media/image-processor.js';
import { ImagesService } from '../src/media/images.service.js';
import type { StorageService } from '../src/media/storage.service.js';
import { demoImage } from './demo-images.js';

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
    colors: [
      ['#144e76', '#0d7b95'],
      ['#0d7b95', '#01d0ce'],
    ],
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
    colors: [['#1f2933', '#144e76']],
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
    colors: [['#4b5563', '#0d7b95']],
    variants: [
      { sku: 'DEMO-MM-4000', label: 'Taille 4000', price: '99.750', stock: 12 },
      { sku: 'DEMO-MM-6000', label: 'Taille 6000', price: '119.250', stock: 0 },
    ],
  },
];

/**
 * Crée ce qui manque, sans jamais modifier ce qui existe : les changements
 * faits dans l'admin sont conservés.
 */
export async function seed(prisma: PrismaClient, storage: StorageService) {
  const images = new ImagesService(storage);
  for (const [type, names] of Object.entries(CATEGORY_NAMES)) {
    for (const [position, name] of names.entries()) {
      const data = { name, type: type as CategoryType, position };
      const slug = slugify(name);
      // Présente par son slug, ou par son nom au premier niveau.
      const existing = await prisma.category.findFirst({
        where: {
          OR: [{ slug }, { name, type: data.type, parentId: null }],
        },
      });
      if (!existing) {
        await prisma.category.create({ data: { ...data, slug } });
      }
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

    // Rattachements et photos : seulement si le produit n'en a pas encore.
    if (!(await prisma.productCategory.count({ where: { productId } }))) {
      const categories = await prisma.category.findMany({
        where: { slug: { in: product.categories } },
        select: { id: true },
      });
      await prisma.productCategory.createMany({
        data: categories.map(({ id }) => ({ productId, categoryId: id })),
      });
    }

    if (!(await prisma.productImage.count({ where: { productId } }))) {
      for (const [position, [from, to]] of product.colors.entries()) {
        const image = await processImage(await demoImage(from, to));
        await prisma.productImage.create({
          data: {
            productId,
            storageKey: await images.store('products', image),
            alt: `${product.name} (photo ${position + 1})`,
            position,
            width: image.width,
            height: image.height,
          },
        });
      }
    }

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
