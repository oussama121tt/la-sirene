import { cn } from '@la-sirene/ui/cn';
import type { ReactNode } from 'react';
import { formatPrice, toMillimes } from '../../lib/price';
import type { CartTotals } from './types';

export interface CartSummaryProps {
  totals: CartTotals;
  /** Zone pour le bouton d'action (passer commande…). */
  children?: ReactNode;
  className?: string;
}

const MINUS = '\u2212';

/** Récapitulatif des montants. Les prix sont recalculés par le serveur. */
export function CartSummary({ totals, children, className }: CartSummaryProps) {
  const delivery = totals.deliveryFee;
  const deliveryLabel =
    delivery === null || delivery === undefined
      ? 'Calculée à l’étape suivante'
      : toMillimes(delivery) === 0n
        ? 'Offerte'
        : formatPrice(delivery);

  return (
    <section
      aria-label="Récapitulatif du panier"
      className={cn(
        'rounded-ui border border-line bg-white p-4',
        className,
      )}
    >
      <dl className="space-y-2 text-sm">
        <div className="flex items-baseline justify-between gap-3">
          <dt className="text-stock-order">Sous-total</dt>
          <dd className="font-semibold text-ink">
            {formatPrice(totals.subtotal)}
          </dd>
        </div>

        {totals.discount && (
          <div className="flex items-baseline justify-between gap-3">
            <dt className="text-stock-order">
              Remise
              {totals.couponCode && (
                <span className="text-stock-order"> ({totals.couponCode})</span>
              )}
            </dt>
            <dd className="font-semibold text-stock-available">
              {`${MINUS}\u00A0${formatPrice(totals.discount)}`}
            </dd>
          </div>
        )}

        <div className="flex items-baseline justify-between gap-3">
          <dt className="text-stock-order">Livraison</dt>
          <dd className="font-semibold text-ink">{deliveryLabel}</dd>
        </div>

        <div className="flex items-baseline justify-between gap-3 border-t border-line pt-2">
          <dt className="text-base font-bold text-brand-navy">Total</dt>
          <dd className="text-lg font-bold text-brand-navy">
            {formatPrice(totals.total)}
          </dd>
        </div>
      </dl>

      <p className="mt-2 text-xs text-stock-order">
        Paiement à la livraison, en espèces
      </p>

      {children && <div className="mt-4">{children}</div>}
    </section>
  );
}
