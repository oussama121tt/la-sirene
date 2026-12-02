import { formatPrice } from '../../lib/money';
import { cn } from '@la-sirene/ui/cn';

export interface OrderTotalsProps {
  subtotal: string;
  deliveryFee: string;
  total: string;
  discount?: string | null;
  className?: string;
}

/** Totaux recalculés côté serveur : remise, frais de livraison, grand total. */
export function OrderTotals({
  subtotal,
  deliveryFee,
  total,
  discount,
  className,
}: OrderTotalsProps) {
  return (
    <dl className={cn('space-y-1', className)}>
      <div className="flex justify-between gap-2 text-sm text-ink">
        <dt>Sous-total</dt>
        <dd className="font-semibold tabular-nums text-brand-navy">
          {formatPrice(subtotal)}
        </dd>
      </div>
      {discount && (
        <div className="flex justify-between gap-2 text-sm text-ink">
          <dt>Remise</dt>
          <dd className="font-semibold tabular-nums text-brand-orange-dark">
            {`− ${formatPrice(discount)}`}
          </dd>
        </div>
      )}
      <div className="flex justify-between gap-2 text-sm text-ink">
        <dt>Frais de livraison</dt>
        <dd className="font-semibold tabular-nums text-brand-navy">
          {formatPrice(deliveryFee)}
        </dd>
      </div>
      <div className="mt-2 flex justify-between gap-2 border-t border-line pt-2">
        <dt className="font-display text-base font-semibold text-brand-navy">
          Total TTC
        </dt>
        <dd className="font-display text-base font-bold tabular-nums text-brand-navy">
          {formatPrice(total)}
        </dd>
      </div>
    </dl>
  );
}
