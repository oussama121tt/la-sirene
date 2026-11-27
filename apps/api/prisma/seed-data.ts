// Catégories réelles de la boutique et produits de démonstration.
// Idempotent : on peut le relancer sans créer de doublons.
import {
  CategoryType,
  ProductStatus,
  type PrismaClient,
} from '../src/generated/prisma/client.js';
import { toKey, uniqueKey } from '../src/attributes/attribute-types.js';
import { slugify } from '../src/categories/slugify.js';
import { processImage } from '../src/media/image-processor.js';
import { ImagesService } from '../src/media/images.service.js';
import type { StorageService } from '../src/media/storage.service.js';
import { BRANDS, FAMILY_ATTRIBUTES } from './catalog-data.js';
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

const demoBrands = [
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
    attributes: { nombre_d_elements: 3, materiau: 'carbone' },
    colors: [
      ['#144e76', '#0d7b95'],
      ['#0d7b95', '#01d0ce'],
    ],
    variants: [
      {
        sku: 'DEMO-CS-420',
        attributes: { longueur: 4.2, poids_de_lancer_maximum: 200 },
        label: '4,20 m',
        price: '189.900',
        stock: 8,
      },
      {
        sku: 'DEMO-CS-450',
        attributes: { longueur: 4.5, poids_de_lancer_maximum: 200 },
        label: '4,50 m',
        price: '209.500',
        stock: 2,
      },
    ],
  },
  {
    slug: 'canne-spinning-demo-240',
    name: 'Canne spinning Démo 2,40 m',
    brand: 'demo-rivage',
    categories: ['spinning', 'cannes'],
    attributes: { nombre_d_elements: 2, materiau: 'composite' },
    colors: [['#1f2933', '#144e76']],
    variants: [
      {
        sku: 'DEMO-CSP-240',
        attributes: { longueur: 2.4, poids_de_lancer_maximum: 30 },
        label: '2,40 m',
        price: '129.000',
        stock: 5,
      },
    ],
  },
  {
    slug: 'moulinet-demo-mer',
    name: 'Moulinet Démo Mer',
    brand: 'demo-marine',
    categories: ['surfcasting', 'moulinets'],
    attributes: { nombre_de_roulements: 6 },
    colors: [['#4b5563', '#0d7b95']],
    variants: [
      {
        sku: 'DEMO-MM-4000',
        attributes: { taille: 4000, rapport_de_recuperation: '5.2:1' },
        label: 'Taille 4000',
        price: '99.750',
        stock: 12,
      },
      {
        sku: 'DEMO-MM-6000',
        attributes: { taille: 6000, rapport_de_recuperation: '4.9:1' },
        label: 'Taille 6000',
        price: '119.250',
        stock: 0,
      },
    ],
  },
];

async function seedAttributes(prisma: PrismaClient) {
  for (const [slug, attributes] of Object.entries(FAMILY_ATTRIBUTES)) {
    const category = await prisma.category.findFirst({
      where: { slug, type: CategoryType.FAMILY },
    });
    if (!category) {
      continue;
    }
    for (const [position, attribute] of attributes.entries()) {
      const key = toKey(attribute.label);
      const existing = await prisma.attributeDefinition.findFirst({
        where: {
          categoryId: category.id,
          OR: [{ key }, { label: attribute.label }],
        },
      });
      if (existing) {
        continue;
      }
      const taken = new Set<string>();
      const options = attribute.options?.map((label) => {
        const id = uniqueKey(label, taken);
        taken.add(id);
        return { id, label };
      });
      await prisma.attributeDefinition.create({
        data: { ...attribute, categoryId: category.id, key, options, position },
      });
    }
  }
}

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

  const brands = [
    ...BRANDS.map((name) => ({ name, slug: slugify(name) })),
    ...demoBrands,
  ];
  for (const [position, brand] of brands.entries()) {
    // Présente par son slug ou son nom : renommée ou non, on n'y touche pas.
    const existing = await prisma.brand.findFirst({
      where: {
        OR: [
          { slug: brand.slug },
          { name: { equals: brand.name, mode: 'insensitive' } },
        ],
      },
    });
    if (!existing) {
      await prisma.brand.create({ data: { ...brand, position } });
    }
  }

  await seedAttributes(prisma);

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
