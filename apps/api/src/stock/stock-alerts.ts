// Alerte de stock bas. Appelé par StockService seulement, dans la même
// transaction que le mouvement.
//
// Règles (produit publié et variante active) :
// - STOCK BAS : le stock passe d'au-dessus du seuil à au seuil ou en dessous,
//   et aucune alerte « stock bas » n'est en cours.
// - RUPTURE : le stock passe à 0, et aucune alerte « rupture » n'est en cours.
//   Un passage direct à 0 ne crée que la rupture.
// - Réarmement : quand le stock repasse au-dessus du seuil.
import type { Prisma } from '../generated/prisma/client.js';

type Tx = Prisma.TransactionClient;

export interface AlertState {
  stock: number;
  lowStockThreshold: number;
}

export interface AlertDecision {
  create: 'LOW_STOCK' | 'OUT_OF_STOCK' | null;
  /** Valeurs des deux marqueurs après décision. */
  lowNotified: boolean;
  outNotified: boolean;
}

export function decideAlert(
  before: AlertState,
  after: AlertState,
  notified: { low: boolean; out: boolean },
  eligible: boolean,
): AlertDecision {
  const keep = { lowNotified: notified.low, outNotified: notified.out };
  if (after.stock > after.lowStockThreshold) {
    return { create: null, lowNotified: false, outNotified: false };
  }
  if (!eligible) {
    return { create: null, ...keep };
  }
  if (after.stock === 0 && before.stock > 0 && !notified.out) {
    return { create: 'OUT_OF_STOCK', lowNotified: true, outNotified: true };
  }
  const crossed = before.stock > before.lowStockThreshold && after.stock > 0;
  if (crossed && !notified.low) {
    return { create: 'LOW_STOCK', ...keep, lowNotified: true };
  }
  return { create: null, ...keep };
}

export async function alertsFor(tx: Tx, variantId: string, before: AlertState) {
  const variant = await tx.productVariant.findUniqueOrThrow({
    where: { id: variantId },
    select: {
      stock: true,
      lowStockThreshold: true,
      isActive: true,
      label: true,
      sku: true,
      lowStockNotifiedAt: true,
      outOfStockNotifiedAt: true,
      product: { select: { name: true, status: true } },
    },
  });
  const notified = {
    low: variant.lowStockNotifiedAt !== null,
    out: variant.outOfStockNotifiedAt !== null,
  };
  const decision = decideAlert(
    before,
    variant,
    notified,
    variant.isActive && variant.product.status === 'ACTIVE',
  );
  const now = new Date();
  const mark = (wanted: boolean, current: Date | null) =>
    wanted ? (current ?? now) : null;
  if (
    decision.lowNotified !== notified.low ||
    decision.outNotified !== notified.out
  ) {
    await tx.productVariant.update({
      where: { id: variantId },
      data: {
        lowStockNotifiedAt: mark(
          decision.lowNotified,
          variant.lowStockNotifiedAt,
        ),
        outOfStockNotifiedAt: mark(
          decision.outNotified,
          variant.outOfStockNotifiedAt,
        ),
      },
    });
  }
  if (decision.create) {
    const name = [variant.product.name, variant.label]
      .filter(Boolean)
      .join(' · ');
    await tx.adminNotification.create({
      data: {
        type: decision.create,
        variantId,
        message:
          decision.create === 'OUT_OF_STOCK'
            ? `Rupture : ${name} (${variant.sku}).`
            : `Stock bas : ${name} (${variant.sku}), ${variant.stock} en stock pour un seuil de ${variant.lowStockThreshold}.`,
      },
    });
  }
}
