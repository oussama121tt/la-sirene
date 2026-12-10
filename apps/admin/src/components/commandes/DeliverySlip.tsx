'use client';

import { Button } from '@la-sirene/ui/button';
import { formatPrice } from '../../lib/money';
import { formatDateFr } from '@la-sirene/format/dates';
import { formatTunisianPhone } from '@la-sirene/format/phone';
import { ORDER_STATUS_LABELS } from '../../lib/commandes/transitions';
import { cn } from '@la-sirene/ui/cn';
import type { AdminOrderDetail } from './types';

export interface DeliverySlipProps {
  order: AdminOrderDetail;
  className?: string;
}

/** Bon de livraison imprimable : coordonnées client, articles et totaux. */
export function DeliverySlip({ order, className }: DeliverySlipProps) {
  return (
    <article
      className={cn('rounded-ui border border-line bg-white p-4', className)}
      data-testid="delivery-slip"
    >
      <header className="flex items-start justify-between gap-2">
        <div>
          <h2 className="font-display text-heading font-semibold text-brand-navy">
            Bon de livraison
          </h2>
          <p className="text-sm text-stock-order">
            Commande n° {order.number}
          </p>
        </div>
        <Button variant="secondary" onClick={() => window.print()}>
          Imprimer
        </Button>
      </header>

      <div className="mt-3 space-y-2 text-sm">
        <p>
          <span className="font-semibold">Expéditeur :</span> La Sirène,
          matériel de pêche tunisien.
        </p>
        <p>
          <span className="font-semibold">Client :</span> {order.customerName}
        </p>
        <p>
          <span className="font-semibold">Téléphone :</span>{' '}
          {formatTunisianPhone(order.phone)}
        </p>
        <p>
          <span className="font-semibold">Livraison :</span>{' '}
          {order.governorate} · {order.address}, {order.city}
        </p>
        <p>
          <span className="font-semibold">Commande passée le :</span>{' '}
          {formatDateFr(order.createdAt)}
        </p>
      </div>

      <ul className="mt-3 divide-y divide-line">
        {order.lines.map((line) => (
          <li
            key={`${line.sku}-${line.variantLabel ?? ''}`}
            className="flex justify-between gap-2 py-1 text-sm"
          >
            <p className="min-w-0">
              {line.name}
              {line.variantLabel ? ` (${line.variantLabel})` : ''} ×{' '}
              {line.quantity}
            </p>
            <p className="font-semibold tabular-nums text-brand-navy">
              {formatPrice(line.lineTotal)}
            </p>
          </li>
        ))}
      </ul>

      <dl className="mt-2 space-y-1 text-sm">
        <div className="flex justify-between gap-2">
          <dt>Sous-total</dt>
          <dd className="font-semibold tabular-nums text-brand-navy">
            {formatPrice(order.subtotal)}
          </dd>
        </div>
        {order.discount ? (
          <div className="flex justify-between gap-2">
            <dt>Remise</dt>
            <dd className="font-semibold tabular-nums text-brand-orange-dark">
              {`− ${formatPrice(order.discount)}`}
            </dd>
          </div>
        ) : null}
        <div className="flex justify-between gap-2">
          <dt>Frais de livraison</dt>
          <dd className="font-semibold tabular-nums text-brand-navy">
            {formatPrice(order.deliveryFee)}
          </dd>
        </div>
        <div className="flex justify-between gap-2 border-t border-line pt-1">
          <dt className="font-semibold text-brand-navy">Total TTC</dt>
          <dd className="font-bold tabular-nums text-brand-navy">
            {formatPrice(order.total)}
          </dd>
        </div>
      </dl>

      <footer className="mt-3">
        <span className="text-sm font-semibold text-ink">
          Statut : {ORDER_STATUS_LABELS[order.status]}
        </span>
        <p className="text-xs text-stock-order">
          Mise à jour :{' '}
          {formatDateFr(
            order.events.at(-1)?.at ?? order.createdAt,
            true,
          )}
        </p>
      </footer>
    </article>
  );
}
