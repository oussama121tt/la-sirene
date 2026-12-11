// La carte produit publique : une seule définition, pour les listes de l'API
// et pour les documents de recherche.
import type { Availability, Prisma } from '../generated/prisma/client.js';
import type { ImagesService } from '../media/images.service.js';

export type PublicStockStatus =
  'IN_STOCK' | 'LOW_STOCK' | 'OUT_OF_STOCK' | 'INCOMING' | 'ON_ORDER';

/** Du plus disponible au moins disponible. */
const RANK: Record<PublicStockStatus, number> = {
  IN_STOCK: 0,
  LOW_STOCK: 1,
  INCOMING: 2,
  ON_ORDER: 3,
  OUT_OF_STOCK: 4,
};

export function publicStatus(variant: {
  stock: number;
  lowStockThreshold: number;
  availability: Availability;
}): PublicStockStatus {
  if (variant.stock > variant.lowStockThreshold) return 'IN_STOCK';
  if (variant.stock > 0) return 'LOW_STOCK';
  return variant.availability;
}

/** Le meilleur statut parmi les variantes. */
export function bestStatus(
  variants: Parameters<typeof publicStatus>[0][],
): PublicStockStatus {
  return (
    variants.map(publicStatus).sort((a, b) => RANK[a] - RANK[b])[0] ??
    'OUT_OF_STOCK'
  );
}

export const money = (value: Prisma.Decimal | null) =>
  value?.toFixed(3) ?? null;

export interface ImageRow {
  storageKey: string;
  alt: string;
  width: number;
  height: number;
}

export function publicImage(images: ImagesService, row: ImageRow | null) {
  return row
    ? {
        urls: images.publicUrls(row.storageKey),
        alt: row.alt,
        width: row.width,
        height: row.height,
      }
    : null;
}

export interface CardRow {
  slug: string;
  name: string;
  brand: { name: string; isActive: boolean } | null;
  images: ImageRow[];
  variants: {
    price: Prisma.Decimal | null;
    compareAtPrice: Prisma.Decimal | null;
    position: number;
    stock: number;
    lowStockThreshold: number;
    availability: Availability;
  }[];
  // Dénormalisé : la moyenne affichée sur la carte, sans agrégation par
  // produit à chaque page de liste (voir reviews/review-summary.ts).
  reviewsCount: number;
  reviewsSum: number;
}

/** `variants` : les variantes actives seulement. */
export function productCard(images: ImagesService, row: CardRow) {
  const variants = row.variants.filter((variant) => variant.price !== null);
  const ordered = [...variants].sort(
    (a, b) => a.price!.comparedTo(b.price!) || a.position - b.position,
  );
  const cheapest = ordered[0];
  const dearest = ordered.at(-1);
  return {
    href: `/produit/${row.slug}`,
    name: row.name,
    brand: row.brand?.isActive ? row.brand.name : null,
    image: publicImage(images, row.images[0] ?? null),
    price: money(cheapest?.price ?? null) ?? '0.000',
    priceMax:
      cheapest && dearest && !dearest.price!.equals(cheapest.price!)
        ? money(dearest.price)
        : null,
    compareAtPrice: cheapest?.compareAtPrice?.greaterThan(cheapest.price!)
      ? money(cheapest.compareAtPrice)
      : null,
    stockStatus: bestStatus(variants),
    // Affichée sur la carte seulement s'il existe au moins un avis publié.
    rating:
      row.reviewsCount > 0
        ? {
            average: Math.round((row.reviewsSum / row.reviewsCount) * 10) / 10,
            count: row.reviewsCount,
          }
        : null,
  };
}

export type ProductCard = ReturnType<typeof productCard>;
