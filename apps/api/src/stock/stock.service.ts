// LA SEULE PORTE D'ENTRÉE DU STOCK. Aucun autre code n'écrit
// ProductVariant.stock, les dates d'alerte ni StockMovement (un test le
// vérifie). Les ventes du sprint 4 passeront aussi par ici.
//
// Chaque appel se fait dans la transaction de l'appelant. Pas de dépendance à
// Nest : le seed s'en sert aussi.
import type {
  Prisma,
  StockAdjustmentReason,
  StockMovementReason,
} from '../generated/prisma/client.js';
import { alertsFor, reconcileAlerts } from './stock-alerts.js';

type Tx = Prisma.TransactionClient;

export class StockError extends Error {
  constructor(
    readonly code: 'NOT_FOUND' | 'NEGATIVE',
    readonly variantId: string,
    /** Stock au moment du refus. */
    readonly stock = 0,
  ) {
    super(code);
  }
}

/** Un écart à appliquer, ou la quantité comptée en inventaire. */
export type StockChange = { delta: number } | { counted: number };

export interface MovementData {
  reason: StockMovementReason;
  motif?: StockAdjustmentReason | null;
  note?: string | null;
  reference?: string | null;
  costPrice?: string | null;
  actorId?: string | null;
  operationId?: string | null;
}

export interface Applied {
  variantId: string;
  stockBefore: number;
  stockAfter: number;
  delta: number;
}

export interface LockedVariant {
  stock: number;
  lowStockThreshold: number;
}

/** Verrouille la ligne : le stock ne bouge plus avant la fin de la transaction. */
export async function lockVariant(
  tx: Tx,
  variantId: string,
): Promise<LockedVariant> {
  const [row] = await tx.$queryRaw<LockedVariant[]>`
    SELECT stock, "lowStockThreshold" FROM "ProductVariant"
    WHERE id = ${variantId} FOR UPDATE`;
  if (!row) {
    throw new StockError('NOT_FOUND', variantId);
  }
  return row;
}

export const StockService = {
  /**
   * Applique un mouvement : mise à jour atomique (refusée si le stock devenait
   * négatif), trace, puis alerte. Écart nul : rien n'est écrit.
   */
  async apply(
    tx: Tx,
    variantId: string,
    change: StockChange,
    data: MovementData,
  ): Promise<Applied> {
    let delta: number;
    if ('counted' in change) {
      // L'écart dépend du stock actuel : on le lit sous verrou.
      const { stock } = await lockVariant(tx, variantId);
      delta = change.counted - stock;
      if (delta === 0) {
        return { variantId, stockBefore: stock, stockAfter: stock, delta };
      }
    } else {
      delta = change.delta;
      if (delta === 0) {
        const { stock } = await lockVariant(tx, variantId);
        return { variantId, stockBefore: stock, stockAfter: stock, delta };
      }
    }

    // « stock = stock + delta » sous condition : aucune lecture préalable ne
    // peut être dépassée par une autre transaction. La contrainte CHECK de la
    // base reste le dernier rempart.
    const [row] = await tx.$queryRaw<LockedVariant[]>`
      UPDATE "ProductVariant"
      SET stock = stock + ${delta}::int, "updatedAt" = now()
      WHERE id = ${variantId} AND stock + ${delta}::int >= 0
      RETURNING stock, "lowStockThreshold"`;
    if (!row) {
      const current = await lockVariant(tx, variantId);
      throw new StockError('NEGATIVE', variantId, current.stock);
    }
    const stockAfter = row.stock;
    const stockBefore = stockAfter - delta;
    await tx.stockMovement.create({
      data: { ...data, variantId, delta, stockBefore, stockAfter },
    });
    await alertsFor(tx, variantId, {
      stock: stockBefore,
      lowStockThreshold: row.lowStockThreshold,
    });
    return { variantId, stockBefore, stockAfter, delta };
  },

  /** Efface le stock initial d'une variante qu'on supprime. */
  forget(tx: Tx, variantIds: string[]) {
    return tx.stockMovement.deleteMany({
      where: { variantId: { in: variantIds } },
    });
  },

  /**
   * Publication ou réactivation : la variante est évaluée comme si son stock
   * venait de passer sous le seuil. Mêmes règles : une seule alerte, réarmée
   * au-dessus du seuil.
   */
  async becameEligible(tx: Tx, variantIds: string[]) {
    // Toujours dans le même ordre : pas d'interblocage.
    for (const variantId of [...variantIds].sort()) {
      const { lowStockThreshold } = await lockVariant(tx, variantId);
      await alertsFor(tx, variantId, {
        stock: lowStockThreshold + 1,
        lowStockThreshold,
      });
    }
  },

  /** Voir reconcileAlerts() : alertes d'accord avec le stock, sans doublon. */
  reconcileAlerts,

  /**
   * Après un changement de seuil. `before` est l'état lu avec lockVariant()
   * avant la modification.
   */
  thresholdChanged(tx: Tx, variantId: string, before: LockedVariant) {
    return alertsFor(tx, variantId, before);
  },
};
