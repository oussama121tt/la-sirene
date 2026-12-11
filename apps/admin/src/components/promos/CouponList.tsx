import type { ReactNode } from 'react';
import { Badge } from '@la-sirene/ui/badge';
import { cn } from '@la-sirene/ui/cn';
import { formatPrice } from '../../lib/money';
import {
  COUPON_KIND_LABELS,
  COUPON_STATE_LABELS,
  couponState,
  type Coupon,
  type CouponState,
} from '../../lib/promos/discount';

export interface CouponListProps {
  coupons: Coupon[];
  /** Modifier / désactiver, à côté de chaque code. */
  renderActions?: (coupon: Coupon) => ReactNode;
  emptyLabel?: string;
  className?: string;
}

const STATE_TONES: Record<CouponState, 'available' | 'incoming' | 'onOrder' | 'neutral'> = {
  ACTIVE: 'available',
  SCHEDULED: 'incoming',
  EXPIRED: 'onOrder',
  USED: 'neutral',
  DISABLED: 'neutral',
};

function stateOf(coupon: Coupon): CouponState {
  return couponState(coupon, new Date());
}

function kindLabel(coupon: Coupon): string {
  if (coupon.kind === 'PERCENT') {
    return `${coupon.value} %`;
  }
  return `${COUPON_KIND_LABELS.AMOUNT} ${formatPrice(coupon.value).replace(' DT', '')}`;
}

/** Codes promo : cartes sur téléphone, tableau à partir de 1024 px. */
export function CouponList({
  coupons,
  renderActions,
  emptyLabel = 'Aucun code promo',
  className,
}: CouponListProps) {
  if (coupons.length === 0) {
    return (
      <p className={cn('py-6 text-center text-stock-order', className)}>
        {emptyLabel}
      </p>
    );
  }

  return (
    <div className={cn('min-w-0', className)}>
      <ul className="space-y-3 lg:hidden">
        {coupons.map((coupon) => {
          const state = stateOf(coupon);
          return (
            <li
              key={coupon.id}
              className="rounded-ui border border-line bg-white p-3"
            >
              <div className="flex items-start justify-between gap-2">
                <p className="font-display font-semibold text-brand-navy">
                  {coupon.code}
                </p>
                <Badge tone={STATE_TONES[state]}>{COUPON_STATE_LABELS[state]}</Badge>
              </div>
              <p className="mt-1 text-sm font-semibold text-ink">
                {kindLabel(coupon)}
              </p>
              <p className="text-sm text-stock-order">
                {coupon.usedCount}
                {coupon.usageLimit ? ` / ${coupon.usageLimit}` : ' utilisations'}
              </p>
              {renderActions && (
                <div className="mt-2 flex gap-2">{renderActions(coupon)}</div>
              )}
            </li>
          );
        })}
      </ul>

      <div className="hidden overflow-x-auto lg:block">
        <table className="w-full text-left text-sm">
          <caption className="sr-only">Liste des codes promo</caption>
          <thead>
            <tr className="border-b border-line text-stock-order">
              <th scope="col" className="py-2 pr-3 font-semibold">Code</th>
              <th scope="col" className="py-2 pr-3 font-semibold">Type</th>
              <th scope="col" className="py-2 pr-3 text-right font-semibold">Valeur</th>
              <th scope="col" className="py-2 pr-3 text-right font-semibold">Utilisations</th>
              <th scope="col" className="py-2 pr-3 font-semibold">État</th>
              {renderActions && (
                <th scope="col" className="py-2 font-semibold">
                  Actions
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {coupons.map((coupon) => {
              const state = stateOf(coupon);
              return (
                <tr key={coupon.id} className="border-b border-line/60">
                  <td className="py-2 pr-3 font-semibold text-brand-navy">
                    {coupon.code}
                  </td>
                  <td className="py-2 pr-3">{kindLabel(coupon)}</td>
                  <td className="py-2 pr-3 text-right tabular-nums">
                    {coupon.kind === 'PERCENT'
                      ? `${coupon.value} %`
                      : formatPrice(coupon.value)}
                  </td>
                  <td className="py-2 pr-3 text-right tabular-nums">
                    {coupon.usedCount}
                    {coupon.usageLimit ? ` / ${coupon.usageLimit}` : ''}
                  </td>
                  <td className="py-2 pr-3">
                    <Badge tone={STATE_TONES[state]}>{COUPON_STATE_LABELS[state]}</Badge>
                  </td>
                  {renderActions && (
                    <td className="py-2">
                      <div className="flex gap-2">{renderActions(coupon)}</div>
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
