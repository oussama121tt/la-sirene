import { couponState, COUPON_STATE_LABELS, discountFor, discountMillimes } from './discount';
import type { Coupon } from './discount';

function coupon(overrides: Partial<Coupon> = {}): Coupon {
  return {
    id: 'c1',
    code: 'SAINT15',
    kind: 'PERCENT',
    value: '15',
    minSubtotal: null,
    startsAt: null,
    endsAt: null,
    usageLimit: 100,
    usedCount: 0,
    active: true,
    ...overrides,
  };
}

describe('discountMillimes', () => {
  it('calcule un pourcentage arrondi à l’euro le plus bas', () => {
    expect(discountMillimes(coupon(), '12500.000')).toBe(1875000n);
  });

  it('calcule un montant fixe et plafonne sur le sous-total', () => {
    expect(discountMillimes(coupon({ kind: 'AMOUNT', value: '50.000' }), '30.000')).toBe(
      30000n,
    );
  });

  it('refuse un code sous le minimum de sous-total', () => {
    expect(
      discountMillimes(coupon({ minSubtotal: '100.000' }), '30.000'),
    ).toBeNull();
  });

  it('retourne zéro pour un pourcentage nul', () => {
    expect(discountMillimes(coupon({ value: '0' }), '12500.000')).toBe(0n);
  });
});

describe('discountFor', () => {
  it('formate la remise en dinars à trois décimales', () => {
    expect(discountFor(coupon(), '12500.000')).toBe('1875.000');
  });

  it('renvoie null quand le code ne s’applique pas', () => {
    expect(discountFor(coupon({ minSubtotal: '100.000' }), '30.000')).toBeNull();
  });
});

describe('couponState', () => {
  it('suit l’activation, les dates et les usages', () => {
    const now = new Date('2026-12-02T10:00:00Z');

    expect(couponState(coupon(), now)).toBe('ACTIVE');
    expect(couponState(coupon({ active: false }), now)).toBe('DISABLED');
    expect(
      couponState(coupon({ startsAt: '2026-12-03T00:00:00Z' }), now),
    ).toBe('SCHEDULED');
    expect(
      couponState(coupon({ endsAt: '2026-12-01T00:00:00Z' }), now),
    ).toBe('EXPIRED');
    expect(
      couponState(
        coupon({ usageLimit: 2, usedCount: 2 }),
        now,
      ),
    ).toBe('USED');
  });

  it('expose les libellés français', () => {
    expect(COUPON_STATE_LABELS.ACTIVE).toBe('Active');
  });
});
