// Produits de démonstration, repérés par le préfixe de SKU « DEMO- ».
// Six produits publiés cohérents avec les familles, et un brouillon incomplet.
import { familyDefinitions } from '../src/attributes/definitions.js';
import {
  ProductStatus,
  type Prisma,
  type PrismaClient,
} from '../src/generated/prisma/client.js';
import { processImage } from '../src/media/image-processor.js';
import type { ImagesService } from '../src/media/images.service.js';
import { searchText, skuBase, variantLabel } from '../src/products/rules.js';
import { StockService } from '../src/stock/stock.service.js';
import { demoImage } from './demo-images.js';

interface DemoVariant {
  attributes?: Record<string, string | number>;
  price?: string;
  compareAtPrice?: string;
  costPrice?: string;
  stock?: number;
}

interface DemoProduct {
  slug: string;
  name: string;
  brand?: 'demo-marine' | 'demo-rivage';
  family: string;
  techniques: string[];
  shortDescription: string;
  description?: string;
  attributes?: Record<string, string | number>;
  status: ProductStatus;
  /** Dégradés des photos générées. */
  colors: [string, string][];
  variants: DemoVariant[];
}

const published = ProductStatus.ACTIVE;

export const DEMO_PRODUCTS: DemoProduct[] = [
  {
    slug: 'canne-surfcasting-demo',
    name: 'Canne surfcasting Démo Horizon',
    brand: 'demo-marine',
    family: 'cannes',
    techniques: ['surfcasting'],
    shortDescription: 'Canne de plage en carbone, trois longueurs.',
    description:
      'Pour la pêche depuis la plage.\n\n- Trois brins\n- Porte-moulinet vissé',
    attributes: {
      nombre_d_elements: 3,
      materiau: 'carbone',
      type_d_assemblage: 'emboitement',
    },
    status: published,
    colors: [
      ['#144e76', '#0d7b95'],
      ['#0d7b95', '#01d0ce'],
    ],
    variants: [
      {
        attributes: { longueur: 4.2, poids_de_lancer_maximum: 200 },
        price: '189.900',
        compareAtPrice: '219.000',
        costPrice: '120.000',
        stock: 8,
      },
      {
        attributes: { longueur: 4.5, poids_de_lancer_maximum: 200 },
        price: '209.500',
        costPrice: '134.500',
        stock: 2,
      },
      {
        attributes: { longueur: 4.8, poids_de_lancer_maximum: 250 },
        price: '229.000',
        costPrice: '150.000',
        stock: 5,
      },
    ],
  },
  {
    slug: 'moulinet-demo-mer',
    name: 'Moulinet Démo Mer',
    brand: 'demo-marine',
    family: 'moulinets',
    techniques: ['surfcasting'],
    shortDescription: 'Moulinet pour la mer, deux tailles.',
    attributes: { nombre_de_roulements: 6 },
    status: published,
    colors: [['#4b5563', '#0d7b95']],
    variants: [
      {
        attributes: { taille: 4000, rapport_de_recuperation: '5.2:1' },
        price: '99.750',
        costPrice: '61.000',
        stock: 12,
      },
      {
        attributes: { taille: 6000, rapport_de_recuperation: '4.9:1' },
        price: '119.250',
        costPrice: '74.000',
        stock: 0,
      },
    ],
  },
  {
    slug: 'tresse-demo-300',
    name: 'Tresse Démo Courant 300 m',
    brand: 'demo-rivage',
    family: 'fils-et-tresses',
    techniques: ['peche-en-bateau', 'jigging'],
    shortDescription: 'Tresse fine en bobine de 300 m.',
    attributes: { type: 'tresse', couleur: 'Vert mousse' },
    status: published,
    colors: [['#14532d', '#65a30d']],
    variants: [
      {
        attributes: {
          diametre: 0.16,
          resistance: 9.5,
          longueur_de_la_bobine: 300,
        },
        price: '45.000',
        stock: 20,
      },
      {
        attributes: {
          diametre: 0.2,
          resistance: 13,
          longueur_de_la_bobine: 300,
        },
        price: '48.500',
        stock: 3,
      },
      {
        attributes: {
          diametre: 0.25,
          resistance: 18.5,
          longueur_de_la_bobine: 300,
        },
        price: '52.900',
        stock: 14,
      },
    ],
  },
  {
    slug: 'leurre-demo-nageur',
    name: 'Leurre Démo Éclair',
    brand: 'demo-rivage',
    family: 'leurres',
    techniques: ['spinning'],
    shortDescription: 'Poisson nageur coulant, quatre couleurs.',
    attributes: { type: 'poisson_nageur', nage: 'coulant' },
    status: published,
    colors: [['#0369a1', '#f59e0b']],
    variants: ['Sardine', 'Maquereau', 'Orange fluo', 'Blanc nacré'].map(
      (couleur, index) => ({
        attributes: { couleur, longueur: 110, poids: 18.5 },
        price: '22.500',
        stock: [9, 6, 2, 11][index],
      }),
    ),
  },
  {
    slug: 'combinaison-demo-5mm',
    name: 'Combinaison Démo Apnée 5 mm',
    brand: 'demo-marine',
    family: 'combinaisons-et-neoprene',
    techniques: ['chasse-sous-marine'],
    shortDescription: 'Combinaison en néoprène de 5 mm, quatre tailles.',
    status: published,
    colors: [['#111827', '#1f6f8b']],
    variants: ['S', 'M', 'L', 'XL'].map((size, index) => ({
      attributes: { taille: size.toLowerCase(), epaisseur: 5 },
      price: '315.000',
      stock: [4, 7, 5, 3][index],
    })),
  },
  {
    slug: 'pique-canne-demo',
    name: 'Pique-canne Démo Alu',
    brand: 'demo-rivage',
    family: 'accessoires',
    techniques: [],
    shortDescription: 'Pique-canne en aluminium, sans déclinaison.',
    status: published,
    colors: [['#6b7280', '#d1d5db']],
    variants: [{ price: '34.900', stock: 15 }],
  },
  {
    slug: 'canne-spinning-demo-brouillon',
    name: 'Canne spinning Démo (à compléter)',
    family: 'cannes',
    techniques: ['spinning'],
    shortDescription: 'Brouillon : il manque la photo, la marque et le prix.',
    attributes: { materiau: 'composite' },
    status: ProductStatus.DRAFT,
    colors: [],
    variants: [{ attributes: { longueur: 2.4 } }],
  },
];

/** Crée les produits absents ; ne modifie jamais ceux qui existent. */
export async function seedDemoProducts(
  prisma: PrismaClient,
  images: ImagesService,
) {
  for (const product of DEMO_PRODUCTS) {
    if (await prisma.product.count({ where: { slug: product.slug } })) {
      continue;
    }
    const categories = await prisma.category.findMany({
      where: { slug: { in: [product.family, ...product.techniques] } },
      select: { id: true, slug: true, type: true, name: true },
    });
    const family = categories.find(
      (entry) => entry.slug === product.family && entry.type === 'FAMILY',
    );
    if (!family) {
      continue;
    }
    const brand =
      product.brand &&
      (await prisma.brand.findUnique({ where: { slug: product.brand } }));
    const definitions = await familyDefinitions(prisma, family.id);
    const [{ number }] = await prisma.$queryRaw<{ number: number }[]>`
      SELECT nextval('"Product_number_seq"')::int AS number`;
    // « DEMO-CAN-0001-1 » : le format court, précédé du repère.
    const base = `DEMO-${skuBase(family.name, number)}`;
    const variants = product.variants.map((variant, index) => ({
      ...variant,
      sku: `${base}-${index + 1}`,
    }));

    // Les fichiers d'abord, effacés si l'enregistrement échoue.
    const photos: Prisma.ProductImageCreateWithoutProductInput[] = [];
    try {
      for (const [position, [from, to]] of product.colors.entries()) {
        const image = await processImage(await demoImage(from, to));
        photos.push({
          storageKey: await images.store('products', image),
          alt: `${product.name} (photo ${position + 1})`,
          position,
          width: image.width,
          height: image.height,
        });
      }
      const created = await prisma.product.create({
        include: { variants: { select: { id: true, sku: true } } },
        data: {
          number,
          slug: product.slug,
          name: product.name,
          shortDescription: product.shortDescription,
          description: product.description,
          attributes: product.attributes ?? {},
          status: product.status,
          searchText: searchText(product.name, variants),
          brandId: brand?.id,
          categories: {
            create: categories.map(({ id }) => ({ categoryId: id })),
          },
          images: { create: photos },
          variants: {
            create: variants.map((variant, position) => {
              const attributes = variant.attributes ?? {};
              return {
                sku: variant.sku,
                attributes,
                label: variantLabel(definitions, attributes),
                price: variant.price,
                compareAtPrice: variant.compareAtPrice,
                costPrice: variant.costPrice,
                position,
              };
            }),
          },
        },
      });
      await prisma.$transaction(async (tx) => {
        for (const variant of created.variants) {
          const stock = variants.find((v) => v.sku === variant.sku)?.stock ?? 0;
          await StockService.apply(
            tx,
            variant.id,
            { delta: stock },
            { reason: 'ADJUSTMENT', motif: 'INITIAL', note: 'Stock initial' },
          );
        }
      });
    } catch (error) {
      await images.discard(photos.map((photo) => photo.storageKey));
      throw error;
    }
  }
}

/** Supprime les produits de démonstration, leurs mouvements et fichiers. */
export async function deleteDemoProducts(
  prisma: PrismaClient,
  images: ImagesService,
) {
  const where = {
    variants: { some: { sku: { startsWith: 'DEMO-' } } },
  } satisfies Prisma.ProductWhereInput;
  const products = await prisma.product.findMany({
    where,
    select: { id: true, name: true, images: { select: { storageKey: true } } },
  });
  const ids = products.map((product) => product.id);
  await prisma.$transaction(async (tx) => {
    const variants = await tx.productVariant.findMany({
      where: { productId: { in: ids } },
      select: { id: true },
    });
    await StockService.forget(
      tx,
      variants.map((variant) => variant.id),
    );
    await tx.product.deleteMany({ where: { id: { in: ids } } });
  });
  await images.discard(
    products.flatMap((product) => product.images.map((i) => i.storageKey)),
  );
  return products.map((product) => product.name);
}
