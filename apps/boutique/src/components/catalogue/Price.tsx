import { cn } from '@la-sirene/ui/cn';
import {
  discountLabel,
  formatPrice,
  toMillimes,
} from '../../lib/price';

export interface PriceProps {
  price: string;
  priceMax?: string | null;
  compareAtPrice?: string | null;
  size?: 'sm' | 'md' | 'lg';
  /** La carte produit pose déjà le badge sur la photo. */
  hideBadge?: boolean;
  className?: string;
}

const SIZES = {
  sm: 'text-sm',
  md: 'text-lg',
  lg: 'text-2xl',
} as const;

/** Prix en dinars, avec ancien prix barré et badge de remise. */
export function Price({
  price,
  priceMax,
  compareAtPrice,
  size = 'md',
  hideBadge = false,
  className,
}: PriceProps) {
  const current = formatPrice(price);
  const from =
    priceMax != null && toMillimes(priceMax) !== toMillimes(price);
  const previous =
    compareAtPrice != null &&
    toMillimes(compareAtPrice) > toMillimes(price)
      ? formatPrice(compareAtPrice)
      : null;
  const badge = hideBadge ? null : discountLabel(price, compareAtPrice);
  const sizeClass = SIZES[size];

  const spoken = [
    from ? `Prix : à partir de ${current}` : `Prix : ${current}`,
    previous ? `, au lieu de ${previous}` : '',
  ].join('');

  return (
    <p
      className={cn(
        'flex flex-wrap items-baseline gap-x-2 gap-y-1',
        className,
      )}
    >
      <span
        aria-hidden="true"
        className="flex flex-wrap items-baseline gap-x-2 gap-y-1"
      >
        {from && (
          <span className="text-sm font-normal text-stock-order">
            À partir de
          </span>
        )}
        <span className={cn('font-bold text-brand-navy', sizeClass)}>
          {current}
        </span>
        {previous && (
          <s className={cn('font-normal text-stock-order', sizeClass)}>
            {previous}
          </s>
        )}
        {badge && (
          <span className="rounded-ui bg-brand-orange-dark px-1.5 py-0.5 text-xs font-semibold whitespace-nowrap text-white">
            {badge}
          </span>
        )}
      </span>
      <span className="sr-only">{spoken}</span>
    </p>
  );
}
