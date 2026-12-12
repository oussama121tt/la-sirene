// Produits de démonstration réalistes : SKU préfixés par DEMO-.
import { familyDefinitions } from '../src/attributes/definitions.js';
import {
  ProductStatus,
  type Prisma,
  type PrismaClient,
} from '../src/generated/prisma/client.js';
import type { ImagesService } from '../src/media/images.service.js';
import { searchText, skuBase, variantLabel } from '../src/products/rules.js';
import { StockService } from '../src/stock/stock.service.js';
import { demoPhoto } from './demo-images.js';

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
  brand?: 'akami' | 'sele' | 'dtd' | 'alcedo';
  family: string;
  techniques: string[];
  shortDescription: string;
  description?: string;
  attributes?: Record<string, string | number>;
  status: ProductStatus;
  colors: [string, string][];
  variants: DemoVariant[];
}

/** Dégradés des photos générées. */
const NAVY: [string, string] = ['#144e76', '#0d7b95'];
const TEAL: [string, string] = ['#0d7b95', '#01d0ce'];
const SAND: [string, string] = ['#f59e0b', '#144e76'];
const SLATE: [string, string] = ['#4b5563', '#0d7b95'];

export const DEMO_PRODUCTS: DemoProduct[] = [
  {
    slug: 'canne-surfcasting-alcedo',
    name: 'Canne surfcasting Alcedo Ocean',
    brand: 'alcedo',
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
    status: ProductStatus.ACTIVE,
    colors: [NAVY, TEAL],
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
    slug: 'canne-spinning-akami',
    name: 'Canne spinning Akami Kuro',
    brand: 'akami',
    family: 'cannes',
    techniques: ['spinning'],
    shortDescription: 'Canne spinning légère en carbone.',
    attributes: {
      nombre_d_elements: 2,
      materiau: 'carbone',
      type_d_assemblage: 'emboitement',
    },
    status: ProductStatus.ACTIVE,
    colors: [TEAL],
    variants: [
      {
        attributes: { longueur: 2.1, poids_de_lancer_maximum: 20 },
        price: '129.900',
        costPrice: '82.000',
        stock: 7,
      },
      {
        attributes: { longueur: 2.4, poids_de_lancer_maximum: 30 },
        price: '149.900',
        compareAtPrice: '169.900',
        costPrice: '96.000',
        stock: 2,
      },
      {
        attributes: { longueur: 2.7, poids_de_lancer_maximum: 40 },
        price: '169.900',
        costPrice: '108.000',
        stock: 5,
      },
    ],
  },
  {
    slug: 'canne-jig-akami',
    name: 'Canne jig Akami Deep Blue',
    brand: 'akami',
    family: 'cannes',
    techniques: ['jigging'],
    shortDescription: 'Canne puissante pour le jig en bateau.',
    attributes: {
      nombre_d_elements: 1,
      materiau: 'carbone',
      type_d_assemblage: 'emboitement',
    },
    status: ProductStatus.ACTIVE,
    colors: [NAVY],
    variants: [
      {
        attributes: { longueur: 1.8, poids_de_lancer_maximum: 250 },
        price: '239.900',
        costPrice: '158.000',
        stock: 1,
      },
    ],
  },
  {
    slug: 'canne-egging-alcedo',
    name: 'Canne egging Alcedo Squid',
    brand: 'alcedo',
    family: 'cannes',
    techniques: ['egging-calamar'],
    shortDescription: 'Canne sensible conçue pour la pêche au calamar.',
    attributes: {
      nombre_d_elements: 2,
      materiau: 'carbone',
      type_d_assemblage: 'emboitement',
    },
    status: ProductStatus.ACTIVE,
    colors: [SAND],
    variants: [
      {
        attributes: { longueur: 2.4, poids_de_lancer_maximum: 25 },
        price: '179.900',
        costPrice: '115.000',
        stock: 4,
      },
      {
        attributes: { longueur: 2.5, poids_de_lancer_maximum: 30 },
        price: '194.900',
        costPrice: '126.000',
        stock: 3,
      },
    ],
  },
  {
    slug: 'moulinet-alcedo-sea-4000',
    name: 'Moulinet Alcedo Sea 4000',
    brand: 'alcedo',
    family: 'moulinets',
    techniques: ['spinning'],
    shortDescription: 'Moulinet mer avec frein progressif.',
    attributes: { nombre_de_roulements: 6 },
    status: ProductStatus.ACTIVE,
    colors: [SLATE],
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
    slug: 'moulinet-akami-surf-7000',
    name: 'Moulinet Akami Surf 7000',
    brand: 'akami',
    family: 'moulinets',
    techniques: ['surfcasting'],
    shortDescription: 'Moulinet robuste pour le surfcasting.',
    attributes: { nombre_de_roulements: 8 },
    status: ProductStatus.ACTIVE,
    colors: [NAVY],
    variants: [
      {
        attributes: { taille: 7000, rapport_de_recuperation: '4.6:1' },
        price: '159.900',
        costPrice: '101.000',
        stock: 6,
      },
    ],
  },
  {
    slug: 'turlutte-sele-eging',
    name: 'Turlutte Sele Eging Pro',
    brand: 'sele',
    family: 'turluttes',
    techniques: ['egging-calamar'],
    shortDescription: 'Turlutte équilibrée pour la pêche du calamar.',
    status: ProductStatus.ACTIVE,
    colors: [SAND],
    variants: [
      {
        attributes: { taille: 2.5, couleur: 'Rose' },
        price: '18.900',
        costPrice: '9.800',
        stock: 5,
      },
      {
        attributes: { taille: 3, couleur: 'Rose' },
        price: '20.900',
        costPrice: '11.000',
        stock: 3,
      },
      {
        attributes: { taille: 3, couleur: 'Orange' },
        price: '20.900',
        costPrice: '11.000',
        stock: 1,
      },
      {
        attributes: { taille: 3.5, couleur: 'Orange' },
        price: '22.900',
        costPrice: '12.200',
        stock: 4,
      },
    ],
  },
  {
    slug: 'turlutte-dtd-premium',
    name: 'Turlutte DTD Premium Oita',
    brand: 'dtd',
    family: 'turluttes',
    techniques: ['egging-calamar'],
    shortDescription: 'Turlutte DTD à la nage naturelle.',
    status: ProductStatus.ACTIVE,
    colors: [TEAL],
    variants: [
      {
        attributes: { taille: 2.5, couleur: 'Blanc nacré' },
        price: '24.900',
        costPrice: '14.000',
        stock: 7,
      },
      {
        attributes: { taille: 3, couleur: 'Blanc nacré' },
        price: '26.900',
        costPrice: '15.200',
        stock: 3,
      },
      {
        attributes: { taille: 3.5, couleur: 'Blanc nacré' },
        price: '28.900',
        costPrice: '16.400',
        stock: 2,
      },
    ],
  },
  {
    slug: 'turlutte-akami-squid',
    name: 'Turlutte Akami Squid Hunter',
    brand: 'akami',
    family: 'turluttes',
    techniques: ['egging-calamar'],
    shortDescription: 'Turlutte Akami pour les sorties au calamar.',
    status: ProductStatus.ACTIVE,
    colors: [SLATE],
    variants: [
      {
        attributes: { taille: 3, couleur: 'Vert' },
        price: '19.900',
        costPrice: '10.500',
        stock: 9,
      },
      {
        attributes: { taille: 3.5, couleur: 'Vert' },
        price: '21.900',
        costPrice: '11.600',
        stock: 5,
      },
    ],
  },
  {
    slug: 'jig-akami-metal',
    name: 'Jig Akami Metal Cast',
    brand: 'akami',
    family: 'jigs',
    techniques: ['jigging'],
    shortDescription: 'Jig métallique pour le lancer et le jig.',
    status: ProductStatus.ACTIVE,
    colors: [NAVY],
    variants: [
      {
        attributes: { poids: 20, couleur: 'Bleu' },
        price: '15.900',
        costPrice: '8.000',
        stock: 9,
      },
      {
        attributes: { poids: 30, couleur: 'Rose' },
        price: '18.900',
        costPrice: '9.600',
        stock: 5,
      },
      {
        attributes: { poids: 40, couleur: 'Argent' },
        price: '22.900',
        costPrice: '11.800',
        stock: 2,
      },
      {
        attributes: { poids: 60, couleur: 'Orange' },
        price: '27.900',
        costPrice: '14.500',
        stock: 4,
      },
    ],
  },
  {
    slug: 'leurre-spinning-akami-minnow',
    name: 'Leurre spinning Akami Minnow',
    brand: 'akami',
    family: 'leurres-de-spinning',
    techniques: ['spinning'],
    shortDescription: 'Poisson nageur pour le lancer en mer.',
    attributes: { nage: 'coulant' },
    status: ProductStatus.ACTIVE,
    colors: [SAND],
    variants: [
      {
        attributes: { couleur: 'Sardine', poids: 18.5, longueur: 110 },
        price: '23.900',
        costPrice: '13.000',
        stock: 6,
      },
      {
        attributes: { couleur: 'Maquereau', poids: 18.5, longueur: 110 },
        price: '23.900',
        costPrice: '13.000',
        stock: 2,
      },
      {
        attributes: { couleur: 'Orange', poids: 18.5, longueur: 110 },
        price: '23.900',
        costPrice: '13.000',
        stock: 4,
      },
    ],
  },
  {
    slug: 'perles-akami-rig',
    name: 'Perles Akami Rig Beads',
    brand: 'akami',
    family: 'perles-et-accessoires-de-montage',
    techniques: [],
    shortDescription: 'Perles de montage pour bas de ligne.',
    status: ProductStatus.ACTIVE,
    colors: [TEAL],
    variants: [
      {
        attributes: { diametre: 3, couleur: 'Rouge', quantite_par_sachet: 20 },
        price: '4.500',
        costPrice: '2.100',
        stock: 10,
      },
      {
        attributes: { diametre: 5, couleur: 'Rouge', quantite_par_sachet: 20 },
        price: '5.500',
        costPrice: '2.600',
        stock: 10,
      },
      {
        attributes: { diametre: 7, couleur: 'Rouge', quantite_par_sachet: 20 },
        price: '6.500',
        costPrice: '3.100',
        stock: 10,
      },
    ],
  },
  {
    slug: 'perles-sele-luminous',
    name: 'Perles Sele Luminous',
    brand: 'sele',
    family: 'perles-et-accessoires-de-montage',
    techniques: [],
    shortDescription: 'Perles lumineuses pour montages en mer.',
    status: ProductStatus.ACTIVE,
    colors: [SAND],
    variants: [
      {
        attributes: { diametre: 5, couleur: 'Vert', quantite_par_sachet: 15 },
        price: '5.900',
        costPrice: '2.800',
        stock: 3,
      },
    ],
  },
  {
    slug: 'hamecons-akami-circular',
    name: 'Hameçons Akami Circular',
    brand: 'akami',
    family: 'hamecons-et-montages',
    techniques: [],
    shortDescription: 'Hameçons résistants pour la pêche en mer.',
    status: ProductStatus.ACTIVE,
    colors: [SLATE],
    variants: [
      {
        attributes: { taille: '2', type: 'simple', quantite_par_sachet: 10 },
        price: '8.900',
        costPrice: '4.200',
        stock: 8,
      },
      {
        attributes: { taille: '1', type: 'simple', quantite_par_sachet: 10 },
        price: '9.500',
        costPrice: '4.500',
        stock: 8,
      },
      {
        attributes: { taille: '1/0', type: 'simple', quantite_par_sachet: 10 },
        price: '10.500',
        costPrice: '5.000',
        stock: 8,
      },
      {
        attributes: { taille: '2/0', type: 'simple', quantite_par_sachet: 10 },
        price: '11.900',
        costPrice: '5.700',
        stock: 8,
      },
    ],
  },
  {
    slug: 'accessoire-sele-clip',
    name: 'Émerillon rapide Sele',
    brand: 'sele',
    family: 'accessoires',
    techniques: [],
    shortDescription: 'Accessoire de montage à changement rapide.',
    status: ProductStatus.ACTIVE,
    colors: [SLATE],
    variants: [
      {
        attributes: { couleur: 'Noir', modele: 'Taille M' },
        price: '7.900',
        stock: 6,
      },
    ],
  },
  {
    slug: 'sac-akami-tackle',
    name: 'Sac Akami Tackle Bag',
    brand: 'akami',
    family: 'bagagerie',
    techniques: [],
    shortDescription: 'Sac de rangement pour leurres et accessoires.',
    status: ProductStatus.ACTIVE,
    colors: [NAVY],
    variants: [
      {
        attributes: { couleur: 'Bleu', modele: 'Moyen' },
        price: '89.900',
        costPrice: '52.000',
        stock: 15,
      },
    ],
  },
  {
    slug: 'tente-dome-4-places',
    name: 'Tente dôme 4 places',
    family: 'tentes',
    techniques: [],
    shortDescription: 'Tente de camping familiale, montage rapide.',
    status: ProductStatus.ACTIVE,
    colors: [TEAL],
    variants: [
      {
        attributes: { capacite: 4, couleur: 'Vert' },
        price: '259.000',
        costPrice: '160.000',
        stock: 8,
      },
    ],
  },
  {
    slug: 'palmes-carbone-longues',
    name: 'Palmes longues en carbone',
    family: 'palmes',
    techniques: [],
    shortDescription: 'Palmes de chasse sous-marine, pale longue.',
    status: ProductStatus.ACTIVE,
    colors: [SLATE],
    variants: [
      {
        attributes: { pointure: '42-43', couleur: 'Noir' },
        price: '219.000',
        costPrice: '135.000',
        stock: 5,
      },
    ],
  },
  {
    slug: 'masque-plongee-bleu',
    name: 'Masque de plongée Abyss',
    family: 'masques-et-tubas',
    techniques: [],
    shortDescription: 'Masque à verre trempé, jupe en silicone.',
    status: ProductStatus.ACTIVE,
    colors: [NAVY],
    variants: [
      {
        attributes: { taille: 'Adulte', couleur: 'Bleu' },
        price: '79.000',
        costPrice: '44.000',
        stock: 12,
      },
    ],
  },
  {
    slug: 'canne-spinning-akami-a-completer',
    name: 'Canne spinning Akami (à compléter)',
    brand: 'akami',
    family: 'cannes',
    techniques: ['spinning'],
    shortDescription: 'Brouillon : il manque la photo et le prix.',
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
  for (const item of DEMO_PRODUCTS) {
    if (await prisma.product.count({ where: { slug: item.slug } })) continue;
    const categories = await prisma.category.findMany({
      where: { slug: { in: [item.family, ...item.techniques] } },
      select: { id: true, slug: true, type: true, name: true },
    });
    const family = categories.find(
      (entry) => entry.slug === item.family && entry.type === 'FAMILY',
    );
    if (!family) continue;
    const brand = item.brand
      ? await prisma.brand.findUnique({ where: { slug: item.brand } })
      : null;
    const definitions = await familyDefinitions(prisma, family.id);
    const [{ number }] = await prisma.$queryRaw<
      { number: number }[]
    >`SELECT nextval('"Product_number_seq"')::int AS number`;
    const base = `DEMO-${skuBase(family.name, number)}`;
    const variants = item.variants.map((variant, index) => ({
      ...variant,
      sku: `${base}-${index + 1}`,
    }));
    const photos: Prisma.ProductImageCreateWithoutProductInput[] = [];
    try {
      for (const [position, [from, to]] of item.colors.entries()) {
        const photo = await demoPhoto(from, to);
        photos.push({
          storageKey: await images.store('products', photo),
          alt: `${item.name} (photo ${position + 1})`,
          position,
          width: photo.width,
          height: photo.height,
        });
      }
      const created = await prisma.product.create({
        include: { variants: { select: { id: true, sku: true } } },
        data: {
          number,
          slug: item.slug,
          name: item.name,
          shortDescription: item.shortDescription,
          description: item.description,
          attributes: item.attributes ?? {},
          status: item.status,
          searchText: searchText(item.name, variants),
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
          const stock =
            variants.find((entry) => entry.sku === variant.sku)?.stock ?? 0;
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
  const ids = products.map((item) => item.id);
  await prisma.$transaction(async (tx) => {
    const variants = await tx.productVariant.findMany({
      where: { productId: { in: ids } },
      select: { id: true },
    });
    await StockService.forget(
      tx,
      variants.map((item) => item.id),
    );
    await tx.product.deleteMany({ where: { id: { in: ids } } });
  });
  await images.discard(
    products.flatMap((item) => item.images.map((image) => image.storageKey)),
  );
  return products.map((item) => item.name);
}
