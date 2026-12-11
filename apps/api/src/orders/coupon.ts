// Évalue un code promo : partagé par l'aperçu du panier (jamais d'écriture)
// et la commande (qui, elle, incrémente usedCount — voir orders.service.ts).
import { Prisma } from '../generated/prisma/client.js';

export type CouponRow = {
  id: string;
  code: string;
  type: 'PERCENT' | 'AMOUNT';
  value: Prisma.Decimal;
  active: boolean;
  startsAt: Date | null;
  endsAt: Date | null;
  minSubtotal: Prisma.Decimal | null;
  usageLimit: number | null;
  usedCount: number;
};

export interface Queryable {
  coupon: {
    findUnique: (args: {
      where: { code: string };
    }) => Promise<CouponRow | null>;
  };
}

export type CouponEvaluation =
  | { ok: true; coupon: CouponRow; discount: Prisma.Decimal }
  | { ok: false; message: string; exhausted?: true };

/** Un code épuisé répond pareil, que la 2e commande arrive pendant ou après la 1re. */
export const COUPON_EXHAUSTED = 'Ce code promo n’est plus disponible.';

const money = (value: Prisma.Decimal) => value.toFixed(3);

export async function evaluateCoupon(
  client: Queryable,
  code: string,
  subtotal: Prisma.Decimal,
  now = new Date(),
): Promise<CouponEvaluation> {
  const coupon = await client.coupon.findUnique({ where: { code } });
  if (!coupon || !coupon.active) {
    return { ok: false, message: 'Code promo inconnu.' };
  }
  if (coupon.startsAt && now < coupon.startsAt) {
    return { ok: false, message: 'Ce code n’est pas encore actif.' };
  }
  if (coupon.endsAt && now > coupon.endsAt) {
    return { ok: false, message: 'Ce code a expiré.' };
  }
  if (coupon.minSubtotal && subtotal.lessThan(coupon.minSubtotal)) {
    return {
      ok: false,
      message: `Montant minimum pour ce code : ${money(coupon.minSubtotal)} DT.`,
    };
  }
  if (coupon.usageLimit !== null && coupon.usedCount >= coupon.usageLimit) {
    return { ok: false, message: COUPON_EXHAUSTED, exhausted: true };
  }
  const raw =
    coupon.type === 'PERCENT'
      ? subtotal.mul(coupon.value).div(100)
      : coupon.value;
  const discount = raw.greaterThan(subtotal) ? subtotal : raw;
  return { ok: true, coupon, discount };
}
