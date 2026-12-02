export interface Change {
  /** Pourcentage arrondi à une décimale. */
  percent: number;
  direction: 'up' | 'down' | 'flat';
}

/**
 * Variation en pourcentage entre deux valeurs exprimées dans la même unité
 * entière (millimes pour l'argent). Null sans période précédente ou si elle
 * vaut zéro.
 */
export function percentChange(
  current: bigint,
  previous: bigint | null | undefined,
): Change | null {
  if (previous === null || previous === undefined || previous === 0n) {
    return null;
  }

  const diff = current - previous;
  if (diff === 0n) {
    return { percent: 0, direction: 'flat' };
  }

  const negative = diff < 0n;
  const magnitude = negative ? -diff : diff;
  const denominator = previous < 0n ? -previous : previous;
  // Dixièmes de pour cent, arrondis au plus proche, sans flottant.
  const tenths = (magnitude * 2000n + denominator) / (denominator * 2n);
  const percent = Number(tenths) / 10;

  return {
    percent: negative ? -percent : percent,
    direction: negative ? 'down' : 'up',
  };
}
