import { cn } from '@la-sirene/ui/cn';
import Link from 'next/link';
import { discountLabel } from '../../lib/price';
import { Price } from './Price';
import { StockStatusLabel } from './StockStatusLabel';
import type { ProductCardData } from './types';

export interface ProductCardProps {
  product: ProductCardData;
  /** Vrai pour les premières cartes visibles : image chargée sans attendre. */
  priority?: boolean;
  className?: string;
}

const IMAGE_SIZES =
  '(min-width: 1280px) 20vw, (min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw';

/** Visuel de remplacement, partagé avec la galerie. */
export function ProductImagePlaceholder({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        'flex size-full items-center justify-center bg-surface text-line',
        className,
      )}
    >
      <svg
        viewBox="0 0 48 48"
        className="size-12 fill-none stroke-current stroke-2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M4 24c7-8 15-11 22-11 6 0 11 4 14 11-3 7-8 11-14 11-7 0-15-3-22-11Z" />
        <path d="M40 24l6-7v14l-6-7Z" />
        <circle cx="15" cy="21" r="1.5" className="fill-current" />
      </svg>
    </div>
  );
}

/** Carte produit : un seul lien, du visuel jusqu'au statut de stock. */
export function ProductCard({
  product,
  priority = false,
  className,
}: ProductCardProps) {
  const { image, brand, name, href, stockStatus } = product;
  const badge = discountLabel(product.price, product.compareAtPrice);
  const outOfStock = stockStatus === 'OUT_OF_STOCK';

  return (
    <Link
      href={href}
      aria-label={name}
      className={cn(
        'group flex flex-col overflow-hidden rounded-ui border border-line bg-white hover:shadow-md focus-visible:ring-2 focus-visible:ring-brand-teal focus-visible:ring-offset-2',
        className,
      )}
    >
      <div className="relative aspect-square w-full overflow-hidden bg-surface">
        {image ? (
          // eslint-disable-next-line @next/next/no-img-element -- images déjà redimensionnées par l'API
          <img
            src={image.urls['800']}
            srcSet={`${image.urls['400']} 400w, ${image.urls['800']} 800w, ${image.urls['1600']} 1600w`}
            sizes={IMAGE_SIZES}
            alt={image.alt}
            width={image.width}
            height={image.height}
            loading={priority ? 'eager' : 'lazy'}
            fetchPriority={priority ? 'high' : undefined}
            decoding="async"
            className={cn(
              'size-full object-cover transition-transform duration-200 ease-brand group-hover:scale-[1.03] group-active:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100 motion-reduce:group-active:scale-100',
              outOfStock && 'opacity-70',
            )}
          />
        ) : (
          <ProductImagePlaceholder />
        )}
        {badge && (
          <span className="absolute top-2 left-2 rounded-ui bg-brand-orange-dark px-1.5 py-0.5 text-xs font-semibold whitespace-nowrap text-white">
            {badge}
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-1 p-3">
        {brand && (
          <p className="text-xs font-semibold tracking-wide text-stock-order uppercase">
            {brand}
          </p>
        )}
        <h3 className="line-clamp-2 text-base font-semibold text-ink">
          {name}
        </h3>
        <Price
          price={product.price}
          priceMax={product.priceMax}
          size="sm"
          className="mt-auto pt-1"
        />
        <StockStatusLabel status={stockStatus} size="sm" />
      </div>
    </Link>
  );
}
