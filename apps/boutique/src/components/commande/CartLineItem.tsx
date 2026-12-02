'use client';

import { Button } from '@la-sirene/ui/button';
import { cn } from '@la-sirene/ui/cn';
import Link from 'next/link';
import { formatPrice } from '../../lib/price';
import { lineTotal } from '../../lib/commande/cart-math';
import { Price } from '../catalogue/Price';
import { ProductImagePlaceholder } from '../catalogue/ProductCard';
import type { CartLine } from './types';
import { QuantityStepper } from './QuantityStepper';

export interface CartLineItemProps {
  line: CartLine;
  onQuantityChange: (quantity: number) => void;
  onRemove: () => void;
  busy?: boolean;
  className?: string;
}

/** Ligne du panier : visuel, prix unitaire, quantité et total de la ligne. */
export function CartLineItem({
  line,
  onQuantityChange,
  onRemove,
  busy = false,
  className,
}: CartLineItemProps) {
  const outOfStock = line.stockStatus === 'OUT_OF_STOCK';
  const overStock = !outOfStock && line.quantity > line.maxQuantity;
  const total = formatPrice(lineTotal(line.unitPrice, line.quantity));
  const availableLabel =
    line.maxQuantity > 1 ? 'disponibles' : 'disponible';

  return (
    <article
      aria-busy={busy || undefined}
      className={cn(
        'flex gap-3 border-b border-line py-3 last:border-b-0',
        busy && 'opacity-60',
        className,
      )}
    >
      <div className="relative size-18 shrink-0 overflow-hidden rounded-ui bg-surface">
        {line.image ? (
          // eslint-disable-next-line @next/next/no-img-element -- images déjà redimensionnées par l'API
          <img
            src={line.image.urls['400']}
            alt={line.image.alt}
            width={line.image.width}
            height={line.image.height}
            loading="lazy"
            decoding="async"
            className={cn(
              'size-full object-cover',
              outOfStock && 'opacity-70',
            )}
          />
        ) : (
          <ProductImagePlaceholder />
        )}
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-1">
        {line.brand && (
          <p className="text-xs font-semibold tracking-wide text-stock-order uppercase">
            {line.brand}
          </p>
        )}
        <h3 className="line-clamp-2 text-base font-semibold text-ink">
          <Link
            href={line.productHref}
            className="inline-flex min-h-11 items-center rounded-ui hover:text-brand-navy focus-visible:ring-2 focus-visible:ring-brand-teal"
          >
            {line.name}
          </Link>
        </h3>
        {line.variantLabel && (
          <p className="text-sm text-stock-order">{line.variantLabel}</p>
        )}
        <p className="text-xs text-stock-order">Réf. {line.sku}</p>

        <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
          <Price
            price={line.unitPrice}
            compareAtPrice={line.compareAtPrice}
            size="sm"
          />
          {outOfStock ? (
            <p className="text-sm font-medium text-stock-order">
              Ce produit n&apos;est plus disponible
            </p>
          ) : (
            <QuantityStepper
              value={line.quantity}
              max={line.maxQuantity}
              onChange={onQuantityChange}
              disabled={busy}
              productName={line.name}
            />
          )}
        </div>

        {overStock && (
          <p className="text-sm font-medium text-stock-incoming">
            Plus que {line.maxQuantity} {availableLabel}
          </p>
        )}

        <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
          <p className="text-base font-bold text-brand-navy">
            <span className="sr-only">Total de la ligne : </span>
            <span>{total}</span>
          </p>
          <Button
            variant="destructive"
            aria-label={`Retirer ${line.name} du panier`}
            onClick={onRemove}
            disabled={busy}
          >
            Retirer
          </Button>
        </div>
      </div>
    </article>
  );
}
