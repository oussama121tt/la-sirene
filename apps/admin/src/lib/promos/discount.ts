import { toMillimes } from '../money';

export type CouponKind = 'PERCENT' | 'AMOUNT';

export interface Coupon {
  id: string;
  code: string;
  kind: CouponKind;
  /** « 15 » pour un pourcentage, « 50.000 » pour un montant en dinars. */
  value: string;
  minSubtotal: string | null;
  startsAt: string | null;
  endsAt: string | null;
  usageLimit: number | null;
  usedCount: number;
  active: boolean;
}

export type CouponState = 'ACTIVE' | 'SCHEDULED' | 'EXPIRED' | 'USED' | 'DISABLED';

/** Formatage inverse : millimes entiers → chaîne à 3 décimales. */
function millimesToAmount(millimes: bigint): string {
  const sign = millimes < 0n ? '-' : '';
  const absolute = millimes < 0n ? -millimes : millimes;
  const units = absolute / 1000n;
  const fraction = absolute % 1000n;
  return `${sign}${units}.${fraction.toString().padStart(3, '0')}`;
}

/**
 * Montant de la remise pour un sous-total, en millimes, arrondi à l’euro le
 * plus bas (les dinars sont des unités entières). Null si le code ne s’applique
 * pas (minimum non atteint).
 */
export function discountMillimes(coupon: Coupon, subtotal: string): bigint | null {
  const subtotalMillimes = toMillimes(subtotal);
  if (subtotalMillimes === null) {
    return null;
  }
  const minimum = coupon.minSubtotal ? toMillimes(coupon.minSubtotal) : null;
  if (minimum !== null && minimum > subtotalMillimes) {
    return null;
  }

  let discount: bigint;
  if (coupon.kind === 'PERCENT') {
    const percent = Number(coupon.value);
    discount =
      Number.isFinite(percent) && percent > 0
        ? (subtotalMillimes * BigInt(Math.trunc(percent))) / 100n
        : 0n;
  } else {
    discount = toMillimes(coupon.value) ?? 0n;
  }

  const capped = discount > subtotalMillimes ? subtotalMillimes : discount;
  return capped < 0n ? 0n : capped;
}

/** Remise TTC en dinars pour un code, ou null s’il est inapplicable. */
export function discountFor(
  coupon: Coupon,
  subtotal: string,
): string | null {
  const millimes = discountMillimes(coupon, subtotal);
  return millimes === null ? null : millimesToAmount(millimes);
}

/** État d’un code à un instant donné, sans compter les utilisations. */
export function couponState(
  coupon: Coupon,
  now: Date,
): CouponState {
  if (!coupon.active) {
    return 'DISABLED';
  }
  if (coupon.endsAt && now > new Date(coupon.endsAt)) {
    return 'EXPIRED';
  }
  if (coupon.startsAt && now < new Date(coupon.startsAt)) {
    return 'SCHEDULED';
  }
  if (coupon.usageLimit !== null && coupon.usedCount >= coupon.usageLimit) {
    return 'USED';
  }
  return 'ACTIVE';
}

export const COUPON_STATE_LABELS: Record<CouponState, string> = {
  ACTIVE: 'Active',
  SCHEDULED: 'Programmé',
  EXPIRED: 'Expiré',
  USED: 'Utilisé',
  DISABLED: 'Désactivé',
};

export const COUPON_KIND_LABELS: Record<CouponKind, string> = {
  PERCENT: 'Pourcentage',
  AMOUNT: 'Montant',
};
