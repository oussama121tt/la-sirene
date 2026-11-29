// Montants en dinars (3 décimales). Aucun nombre à virgule flottante : tout
// calcul se fait en millimes entiers (BigInt).

const AMOUNT = /^(\d{1,6})(?:[.,](\d{1,3}))?$/;

/** « 189,900 » → 189900n ; null si ce n'est pas un montant. */
export function toMillimes(text: string): bigint | null {
  const match = AMOUNT.exec(text.replace(/\s/g, ''));
  if (!match) {
    return null;
  }
  return BigInt(match[1]) * 1000n + BigInt((match[2] ?? '').padEnd(3, '0'));
}

/** Espace insécable fine, entre les milliers. */
const THOUSANDS = '\u202F';

/**
 * LE formatage des montants de l'admin : « 13 204,800 ». Tout affichage passe
 * par lui (les champs de saisie, eux, restent sans séparateur).
 */
function format(millimes: bigint): string {
  const sign = millimes < 0n ? '-' : '';
  const value = millimes < 0n ? -millimes : millimes;
  const rest = String(value % 1000n).padStart(3, '0');
  const units = String(value / 1000n).replace(
    /\B(?=(\d{3})+(?!\d))/g,
    THOUSANDS,
  );
  return `${sign}${units},${rest}`;
}

/** Millimes reçus de l'API : « 1234500 » → « 1234,500 DT ». */
export const formatMillimes = (millimes: string) =>
  `${format(BigInt(millimes))} DT`;

/** « 189.900 » → « 189,900 DT ». */
export function formatPrice(amount: string): string {
  const millimes = toMillimes(amount);
  return millimes === null ? amount : `${format(millimes)} DT`;
}

export function priceRange(min: string | null, max: string | null): string {
  if (min === null || max === null) {
    return 'Sans prix';
  }
  return min === max
    ? formatPrice(min)
    : `de ${formatPrice(min).replace(' DT', '')} à ${formatPrice(max)}`;
}

/** Valeur d'un champ de saisie : « 189.900 » → « 189,900 ». */
export const priceInput = (amount: string | null | undefined) =>
  amount ? amount.replace('.', ',') : '';

/**
 * Ce que l'API attend : virgule ou point acceptés, vide = aucun prix. Une
 * saisie incorrecte part telle quelle : l'API répond sous le champ.
 */
export function priceValue(input: string): string | null {
  const text = input.replace(/\s/g, '').replace(',', '.');
  return text === '' ? null : text;
}

/**
 * « Marge : 69,900 DT, soit 36,8 % » (part du prix de vente), ou null s'il
 * manque un des deux prix.
 */
export function margin(price: string, cost: string): string | null {
  const sale = toMillimes(price);
  const bought = toMillimes(cost);
  if (sale === null || bought === null || sale === 0n) {
    return null;
  }
  const amount = sale - bought;
  // Dixièmes de pour cent, arrondis au plus proche, en entiers.
  const half = amount < 0n ? -sale : sale;
  const tenths = (amount * 2000n + half) / (sale * 2n);
  const absolute = tenths < 0n ? -tenths : tenths;
  const percent = `${tenths < 0n ? '-' : ''}${absolute / 10n},${absolute % 10n}`;
  return `Marge : ${format(amount)} DT, soit ${percent} %`;
}
