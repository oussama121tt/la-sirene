// Catégories réelles de la boutique et produits de démonstration.
// Idempotent : on peut le relancer sans créer de doublons.
import {
  CategoryType,
  type PrismaClient,
} from '../src/generated/prisma/client.js';
import { toKey, uniqueKey } from '../src/attributes/attribute-types.js';
import { slugify } from '../src/categories/slugify.js';
import { ImagesService } from '../src/media/images.service.js';
import { StockService } from '../src/stock/stock.service.js';
import type { StorageService } from '../src/media/storage.service.js';
import { BRANDS, FAMILY_ATTRIBUTES } from './catalog-data.js';
import { processImage } from '../src/media/image-processor.js';
import { demoImage } from './demo-images.js';
import { seedDemoProducts } from './demo-products.js';

/** Dégradés des photos de catégories de démonstration. */
const DEMO_COLORS: [string, string][] = [
  ['#144e76', '#0d7b95'],
  ['#0d7b95', '#01d0ce'],
  ['#4b5563', '#0d7b95'],
  ['#f59e0b', '#144e76'],
];

/** Dans l'ordre d'affichage. */
export const CATEGORY_NAMES = {
  [CategoryType.TECHNIQUE]: [
    'Spinning',
    'Jigging',
    'Surfcasting',
    'Egging (calamar)',
  ],
  [CategoryType.FAMILY]: [
    'Cannes',
    'Moulinets',
    'Leurres',
    'Leurres de spinning',
    'Jigs',
    'Turluttes',
    'Hameçons et montages',
    'Perles et accessoires de montage',
    'Accessoires',
    'Bagagerie',
  ],
};
const LEURRES_CHILDREN = ['leurres-de-spinning', 'jigs', 'turluttes'];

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
      // La clé est unique dans la famille : sous-catégories comprises.
      const existing = await prisma.attributeDefinition.findFirst({
        where: {
          category: {
            OR: [{ id: category.id }, { parentId: category.id }],
          },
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
  let created = 0;
  for (const [type, names] of Object.entries(CATEGORY_NAMES)) {
    for (const [position, name] of names.entries()) {
      const slug = slugify(name);
      const parentSlug =
        type === CategoryType.FAMILY && LEURRES_CHILDREN.includes(slug)
          ? 'leurres'
          : null;
      const parent = parentSlug
        ? await prisma.category.findUnique({ where: { slug: parentSlug } })
        : null;
      const data = { name, type: type as CategoryType, position };
      // Présente par son slug, ou par son nom au premier niveau.
      const existing = await prisma.category.findFirst({
        where: {
          OR: [
            { slug },
            { name, type: data.type, parentId: parent?.id ?? null },
          ],
        },
      });
      if (!existing) {
        // Une photo de démonstration, seulement à la création.
        const [from, to] = DEMO_COLORS[created++ % DEMO_COLORS.length];
        const photo = await processImage(await demoImage(from, to));
        await prisma.category.create({
          data: {
            ...data,
            slug,
            parentId: parent?.id ?? null,
            imageKey: await images.store('categories', photo),
          },
        });
      }
    }
  }

  const brands = BRANDS.map((name) => ({ name, slug: slugify(name) }));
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

  await seedDemoProducts(prisma, images);
  // Les variantes créées sous leur seuil reçoivent leur alerte.
  await StockService.reconcileAlerts(prisma);
}
