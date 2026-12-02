// Alerte de stock bas. Appelé par StockService seulement, dans la même
// transaction que le mouvement.
//
// Règles (variante active d'un produit non archivé, brouillon compris) :
// - STOCK BAS : le stock passe d'au-dessus du seuil à au seuil ou en dessous,
//   et aucune alerte « stock bas » n'est en cours.
// - RUPTURE : le stock passe à 0, et aucune alerte « rupture » n'est en cours.
//   Un passage direct à 0 ne crée que la rupture.
// - Réarmement : quand le stock repasse au-dessus du seuil.
import type { Prisma, PrismaClient } from '../generated/prisma/client.js';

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
    variant.isActive && variant.product.status !== 'ARCHIVED',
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
    await tx.adminNotification.create({
      data: {
        type: decision.create,
        variantId,
        message: alertMessage(decision.create, variant),
      },
    });
  }
}

function alertMessage(
  type: 'LOW_STOCK' | 'OUT_OF_STOCK',
  variant: {
    stock: number;
    lowStockThreshold: number;
    label: string;
    sku: string;
    product: { name: string };
  },
) {
  const name = [variant.product.name, variant.label]
    .filter(Boolean)
    .join(' · ');
  return type === 'OUT_OF_STOCK'
    ? `Rupture : ${name} (${variant.sku}).`
    : `Stock bas : ${name} (${variant.sku}), ${variant.stock} en stock pour un seuil de ${variant.lowStockThreshold}.`;
}

export interface Reconciled {
  /** Notifications créées. */
  created: number;
  /** Variantes revenues au-dessus du seuil, de nouveau armées. */
  rearmed: number;
}

/**
 * Remet les alertes d'accord avec le stock réel, sans doublon :
 * - toute variante active d'un produit non archivé (brouillon ou publié) au
 *   seuil ou en dessous, sans alerte en cours, reçoit sa notification ;
 * - toute variante repassée au-dessus du seuil est réarmée.
 * Idempotente. Un verrou de la base fait attendre une exécution simultanée,
 * qui ne trouve alors plus rien à faire.
 */
export async function reconcileAlerts(
  prisma: PrismaClient,
): Promise<Reconciled> {
  return prisma.$transaction(
    async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('stock-alerts'))`;
      const rearmed = await tx.$executeRaw`
        UPDATE "ProductVariant"
        SET "lowStockNotifiedAt" = NULL, "outOfStockNotifiedAt" = NULL
        WHERE stock > "lowStockThreshold"
          AND ("lowStockNotifiedAt" IS NOT NULL
            OR "outOfStockNotifiedAt" IS NOT NULL)`;
      const due = await tx.$queryRaw<
        {
          id: string;
          stock: number;
          lowStockThreshold: number;
          label: string;
          sku: string;
          name: string;
        }[]
      >`
        SELECT v.id, v.stock, v."lowStockThreshold", v.label, v.sku, p.name
        FROM "ProductVariant" v
        JOIN "Product" p ON p.id = v."productId"
        WHERE v."isActive" AND p.status <> 'ARCHIVED'
          AND v.stock <= v."lowStockThreshold"
          AND ((v.stock = 0 AND v."outOfStockNotifiedAt" IS NULL)
            OR (v.stock > 0 AND v."lowStockNotifiedAt" IS NULL))
        ORDER BY v.id
        FOR UPDATE OF v`;
      const now = new Date();
      for (const row of due) {
        const type = row.stock === 0 ? 'OUT_OF_STOCK' : 'LOW_STOCK';
        await tx.adminNotification.create({
          data: {
            type,
            variantId: row.id,
            message: alertMessage(type, {
              ...row,
              product: { name: row.name },
            }),
          },
        });
        // Comme à un mouvement : la rupture marque aussi le stock bas.
        await tx.productVariant.update({
          where: { id: row.id },
          data: {
            lowStockNotifiedAt: now,
            outOfStockNotifiedAt: type === 'OUT_OF_STOCK' ? now : undefined,
          },
        });
      }
      return { created: due.length, rearmed };
    },
    { timeout: 60_000 },
  );
}
