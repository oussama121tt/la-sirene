import type { Prisma } from '../generated/prisma/client.js';

export interface ReviewSummary {
  average: number;
  count: number;
  distribution: Record<1 | 2 | 3 | 4 | 5, number>;
}

/** Recalculé (jamais incrémenté) depuis les avis PUBLIÉS, à chaque
 * changement : approbation, refus, ou modification d'un avis déjà publié. */
export async function recomputeReviewAggregate(
  tx: Prisma.TransactionClient,
  productId: string,
): Promise<void> {
  const rows = await tx.review.groupBy({
    by: ['rating'],
    where: { productId, status: 'APPROVED' },
    _count: true,
  });
  const count = rows.reduce((total, row) => total + row._count, 0);
  const sum = rows.reduce((total, row) => total + row.rating * row._count, 0);
  await tx.product.update({
    where: { id: productId },
    data: { reviewsCount: count, reviewsSum: sum },
  });
}

/** Note moyenne (depuis les colonnes dénormalisées, sans requête
 * supplémentaire) et répartition par étoile (une requête, pour la fiche
 * produit seulement — jamais pour une carte de liste). */
export async function reviewSummary(
  prisma: Prisma.TransactionClient,
  product: { id: string; reviewsCount: number; reviewsSum: number },
): Promise<ReviewSummary> {
  const { reviewsCount: count, reviewsSum: sum } = product;
  const distribution: Record<1 | 2 | 3 | 4 | 5, number> = {
    1: 0,
    2: 0,
    3: 0,
    4: 0,
    5: 0,
  };
  if (count > 0) {
    const rows = await prisma.review.groupBy({
      by: ['rating'],
      where: { productId: product.id, status: 'APPROVED' },
      _count: true,
    });
    for (const row of rows) {
      if (row.rating >= 1 && row.rating <= 5) {
        distribution[row.rating as 1 | 2 | 3 | 4 | 5] = row._count;
      }
    }
  }
  return {
    average: count > 0 ? Math.round((sum / count) * 10) / 10 : 0,
    count,
    distribution,
  };
}
