// Calculs exacts sur des prix en dinars à trois décimales. Tout passe par des
// millimes entiers (BigInt) : jamais de nombre à virgule flottante.
import { toMillimes } from '../price';

const MILLIMES_PER_DINAR = 1000n;

/** 59900n → « 59.700 », toujours trois décimales. */
function fromMillimes(total: bigint): string {
  const dinars = total / MILLIMES_PER_DINAR;
  const millimes = total % MILLIMES_PER_DINAR;
  return `${dinars}.${String(millimes).padStart(3, '0')}`;
}

/** Total d'une ligne : « 19.900 » × 3 → « 59.700 ». */
export function lineTotal(unitPrice: string, quantity: number): string {
  if (!Number.isInteger(quantity) || quantity < 0) {
    throw new Error(`Quantité invalide : ${quantity}`);
  }
  return fromMillimes(toMillimes(unitPrice) * BigInt(quantity));
}

/** Somme exacte d'une liste de prix ; une liste vide vaut « 0.000 ». */
export function sumPrices(prices: string[]): string {
  return fromMillimes(
    prices.reduce((total, price) => total + toMillimes(price), 0n),
  );
}

/** Différence de deux prix, jamais négative : plancher à « 0.000 ». */
export function subtractPrice(a: string, b: string): string {
  const difference = toMillimes(a) - toMillimes(b);
  return fromMillimes(difference > 0n ? difference : 0n);
}
