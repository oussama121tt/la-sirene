const AMOUNT = /^(\d+)(?:[.,](\d{1,3}))?$/;

/**
 * « 12500.500 » → 12 500 500 millimes. Contrairement au champ prix de l'admin,
 * un cumul de ventes peut dépasser six chiffres.
 */
export function parseAmount(price: string): bigint | null {
  const match = AMOUNT.exec(price.replace(/\s/g, ''));
  if (!match) {
    return null;
  }
  return BigInt(match[1]) * 1000n + BigInt((match[2] ?? '').padEnd(3, '0'));
}

/** Millimes → « 12500.500 », pour les fonctions d'abréviation. */
export function amountToDinarText(millimes: bigint): string {
  const sign = millimes < 0n ? '-' : '';
  const value = millimes < 0n ? -millimes : millimes;
  return `${sign}${value / 1000n}.${String(value % 1000n).padStart(3, '0')}`;
}
