// Meilleures ventes : calculées chaque nuit par le worker, jamais pendant une
// requête. Même règle que les statistiques de ventes (stats/daily-sales) :
// seules comptent les commandes confirmées et au-delà ; une annulation ou un
// retour retire la vente au recalcul suivant.
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

export const BESTSELLER_DAYS = 90;
/** Les statuts honorés (voir stats/daily-sales.service.ts). */
export const BESTSELLER_STATUSES = [
  'CONFIRMED',
  'PREPARING',
  'SHIPPED',
  'DELIVERED',
] as const;
/** Sous ce nombre de produits vendus, la section n'a pas de sens : masquée. */
export const BESTSELLER_MIN_PRODUCTS = 4;

const DAY_MS = 24 * 60 * 60_000;

/** Unités par produit, les plus vendus d'abord (ex æquo : ordre stable). */
export function tally(
  lines: { productSlug: string; quantity: number }[],
  idOf: Map<string, string>,
): { productId: string; units: number }[] {
  const units = new Map<string, number>();
  for (const { productSlug, quantity } of lines) {
    const id = idOf.get(productSlug);
    if (!id || quantity <= 0) continue;
    units.set(id, (units.get(id) ?? 0) + quantity);
  }
  return [...units]
    .map(([productId, count]) => ({ productId, units: count }))
    .sort(
      (a, b) => b.units - a.units || a.productId.localeCompare(b.productId),
    );
}

@Injectable()
export class BestsellersService {
  constructor(private readonly prisma: PrismaService) {}

  /** Renvoie le nombre de produits gardés. */
  async recompute(now = new Date()): Promise<number> {
    const since = new Date(now.getTime() - BESTSELLER_DAYS * DAY_MS);
    const [lines, products] = await Promise.all([
      this.prisma.orderItem.findMany({
        where: {
          order: {
            status: { in: [...BESTSELLER_STATUSES] },
            createdAt: { gte: since },
          },
        },
        select: { productSlug: true, quantity: true },
      }),
      this.prisma.product.findMany({ select: { id: true, slug: true } }),
    ]);
    const rows = tally(lines, new Map(products.map((p) => [p.slug, p.id])));
    await this.prisma.$transaction([
      this.prisma.productBestseller.deleteMany(),
      this.prisma.productBestseller.createMany({
        data: rows.map((row) => ({ ...row, updatedAt: now })),
      }),
    ]);
    return rows.length;
  }
}
