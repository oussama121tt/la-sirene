import { parseAmount } from './amount';

function oneDecimal(tenths: bigint): string {
  const whole = tenths / 10n;
  const rest = tenths % 10n;
  return rest === 0n ? String(whole) : `${whole},${rest}`;
}

/** « 950 DT », « 12,5 k DT », « 1,2 M DT » : montants courts pour les axes. */
export function abbreviateAmount(price: string): string {
  const millimes = parseAmount(price);
  if (millimes === null) {
    return price;
  }

  // Arrondi au dinar, moitié vers le haut.
  const dinars = (millimes + 500n) / 1000n;

  // Un « 1000 k DT » serait moins lisible qu'un « 1 M DT ».
  const kTenths = (dinars + 50n) / 100n;
  if (dinars >= 1_000_000n || (dinars >= 1_000n && kTenths >= 10_000n)) {
    return `${oneDecimal((dinars + 50_000n) / 100_000n)} M DT`;
  }
  if (dinars >= 1_000n) {
    return `${oneDecimal(kTenths)} k DT`;
  }
  return `${dinars} DT`;
}
