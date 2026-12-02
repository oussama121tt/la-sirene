import { cn } from '@la-sirene/ui/cn';
import Link from 'next/link';
import { formatPrice } from '../../lib/price';
import { lineTotal } from '../../lib/commande/cart-math';
import { formatTunisianPhone } from '../../lib/commande/phone';
import { ProductImagePlaceholder } from '../catalogue/ProductCard';
import { CartSummary } from './CartSummary';
import type { CartLine, CartTotals, DeliveryAddress } from './types';

export interface OrderRecapProps {
  lines: CartLine[];
  address: DeliveryAddress;
  totals: CartTotals;
  /** Lien « Modifier » de l'adresse. */
  editHref?: string;
  className?: string;
}

/** Récapitulatif compact avant confirmation : lignes, adresse et montants. */
export function OrderRecap({
  lines,
  address,
  totals,
  editHref,
  className,
}: OrderRecapProps) {
  return (
    <div className={cn('space-y-4', className)}>
      <ul className="divide-y divide-line rounded-ui border border-line bg-white">
        {lines.map((line) => (
          <li key={line.id} className="flex items-center gap-3 p-3">
            <div className="relative size-12 shrink-0 overflow-hidden rounded-ui bg-surface">
              {line.image ? (
                // eslint-disable-next-line @next/next/no-img-element -- images déjà redimensionnées par l'API
                <img
                  src={line.image.urls['400']}
                  alt={line.image.alt}
                  width={line.image.width}
                  height={line.image.height}
                  loading="lazy"
                  decoding="async"
                  className="size-full object-cover"
                />
              ) : (
                <ProductImagePlaceholder />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="line-clamp-2 text-sm font-semibold text-ink">
                {line.name}
              </p>
              {line.variantLabel && (
                <p className="text-xs text-stock-order">{line.variantLabel}</p>
              )}
              <p className="text-xs text-stock-order">
                {line.quantity} × {formatPrice(line.unitPrice)}
              </p>
            </div>
            <p className="shrink-0 text-sm font-semibold text-brand-navy">
              {formatPrice(lineTotal(line.unitPrice, line.quantity))}
            </p>
          </li>
        ))}
      </ul>

      <section
        aria-labelledby="recap-adresse"
        className="rounded-ui border border-line bg-white p-4"
      >
        <div className="flex items-start justify-between gap-2">
          <h3
            id="recap-adresse"
            className="text-base font-semibold text-brand-navy"
          >
            Adresse de livraison
          </h3>
          {editHref && (
            <Link
              href={editHref}
              className="inline-flex min-h-11 items-center rounded-ui text-sm font-semibold text-brand-teal underline focus-visible:ring-2 focus-visible:ring-brand-teal"
            >
              Modifier
            </Link>
          )}
        </div>
        <address className="mt-2 space-y-1 text-sm not-italic text-ink">
          <p className="font-semibold">{address.fullName}</p>
          <p>{formatTunisianPhone(address.phone)}</p>
          <p>{address.address}</p>
          <p>
            {address.city}, {address.governorate}
          </p>
          {address.note && (
            <p className="text-stock-order">Note : {address.note}</p>
          )}
        </address>
      </section>

      <CartSummary totals={totals} />
    </div>
  );
}
