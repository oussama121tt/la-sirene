// Données de démonstration, à ne jamais lancer en production.
// Idempotent : on peut le relancer sans créer de doublons.
import { existsSync } from 'node:fs';
import { PrismaPg } from '@prisma/adapter-pg';
import {
  CategoryType,
  PrismaClient,
  ProductStatus,
} from '../src/generated/prisma/client.js';

if (existsSync('.env')) {
  process.loadEnvFile('.env');
}
if (process.env.NODE_ENV === 'production') {
  throw new Error('Le seed de démonstration est interdit en production.');
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

const categories = [
  { slug: 'surfcasting', name: 'Surfcasting', type: CategoryType.TECHNIQUE },
  { slug: 'spinning', name: 'Spinning', type: CategoryType.TECHNIQUE },
  { slug: 'cannes', name: 'Cannes', type: CategoryType.FAMILY },
  { slug: 'moulinets', name: 'Moulinets', type: CategoryType.FAMILY },
];

const brands = [
  { slug: 'demo-marine', name: 'Démo Marine' },
  { slug: 'demo-rivage', name: 'Démo Rivage' },
];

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
    categories: ['surfcasting', 'spinning', 'moulinets'],
    attributes: { roulements: 6 },
    variants: [
      { sku: 'DEMO-MM-4000', label: 'Taille 4000', price: '99.750', stock: 12 },
      { sku: 'DEMO-MM-6000', label: 'Taille 6000', price: '119.250', stock: 0 },
    ],
  },
];

async function main() {
  for (const [position, category] of categories.entries()) {
    await prisma.category.upsert({
      where: { slug: category.slug },
      update: {},
      create: { ...category, position },
    });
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
        categories: {
          create: product.categories.map((slug) => ({
            category: { connect: { slug } },
          })),
        },
      },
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

  console.log(
    `Seed terminé : ${await prisma.category.count()} catégories, ` +
      `${await prisma.brand.count()} marques, ` +
      `${await prisma.product.count()} produits, ` +
      `${await prisma.productVariant.count()} variantes.`,
  );
}

try {
  await main();
} finally {
  await prisma.$disconnect();
}
