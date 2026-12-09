import { Prisma } from '../generated/prisma/client.js';

/** Gratuite au-dessus du seuil, sinon le tarif du gouvernorat ou, à défaut,
 *  le tarif par défaut (0 si aucun des deux n'est réglé). Partagé par le
 *  panier (estimation affichée) et la commande (calcul figé). */
export function deliveryFeeFor(
  settings: {
    defaultFee: Prisma.Decimal | null;
    freeAbove: Prisma.Decimal | null;
    feePerGovernorate: Prisma.JsonValue;
  } | null,
  governorate: string,
  subtotal: Prisma.Decimal,
): Prisma.Decimal {
  if (!settings) return new Prisma.Decimal(0);
  if (settings.freeAbove && subtotal.greaterThanOrEqualTo(settings.freeAbove)) {
    return new Prisma.Decimal(0);
  }
  const perGovernorate =
    settings.feePerGovernorate &&
    typeof settings.feePerGovernorate === 'object' &&
    !Array.isArray(settings.feePerGovernorate)
      ? (settings.feePerGovernorate as Record<string, string>)
      : {};
  const specific = perGovernorate[governorate];
  if (specific) {
    return new Prisma.Decimal(specific);
  }
  return settings.defaultFee ?? new Prisma.Decimal(0);
}
