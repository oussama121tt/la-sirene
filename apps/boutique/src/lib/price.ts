// Les prix circulent sous forme de chaînes en dinars à trois décimales.
// Aucun nombre à virgule flottante : tout se calcule en millimes entiers (BigInt).

/** Des dinars entiers, puis éventuellement trois millimes. */
const PRICE_PATTERN = /^(\d{1,9})(?:\.(\d{3}))?$/;

const THIN_NO_BREAK_SPACE = '\u202F';
const NO_BREAK_SPACE = '\u00A0';
const MINUS = '\u2212';

/**
 * « 189.900 » → 189 900 millimes. Lève une erreur si le format est invalide :
 * mieux vaut une page en erreur qu'un prix faux à l'écran.
 */
export function toMillimes(price: string): bigint {
  const match = PRICE_PATTERN.exec(price);
  if (!match) {
    throw new Error(`Prix invalide : « ${price} »`);
  }
  const [, dinars, millimes = '000'] = match;
  return BigInt(dinars) * 1000n + BigInt(millimes);
}

/** « 13204.800 » → « 13 204,800 DT ». */
export function formatPrice(price: string): string {
  const total = toMillimes(price);
  const dinars = total / 1000n; // division entière
  const millimes = total % 1000n;
  const grouped = String(dinars).replace(
    /\B(?=(\d{3})+(?!\d))/g,
    THIN_NO_BREAK_SPACE,
  );
  const decimals = String(millimes).padStart(3, '0');
  return `${grouped},${decimals}${NO_BREAK_SPACE}DT`;
}

/**
 * Remise en pourcentage, arrondie à l'entier inférieur.
 * Renvoie null si le prix barré n'est pas strictement supérieur au prix.
 */
export function discountPercent(
  price: string,
  compareAtPrice: string,
): number | null {
  const current = toMillimes(price);
  const reference = toMillimes(compareAtPrice);
  if (reference <= current) {
    return null;
  }
  return Number(((reference - current) * 100n) / reference);
}

/** Libellé du badge de remise, ou null s'il n'y a rien à annoncer. */
export function discountLabel(
  price: string,
  compareAtPrice?: string | null,
): string | null {
  if (!compareAtPrice) {
    return null;
  }
  const percent = discountPercent(price, compareAtPrice);
  if (percent === null || percent < 1) {
    return null;
  }
  return `${MINUS}${percent}${NO_BREAK_SPACE}%`;
}
