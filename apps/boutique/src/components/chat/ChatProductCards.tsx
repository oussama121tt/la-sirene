import { cn } from '@la-sirene/ui/cn';
import Link from 'next/link';
import type { ProductCardData } from '../catalogue/types';
import { ProductImagePlaceholder } from '../catalogue/ProductCard';
import { Price } from '../catalogue/Price';
import { StockStatusLabel } from '../catalogue/StockStatusLabel';

export interface ChatProductCardsProps {
  products: ProductCardData[];
  className?: string;
}

/** Six produits au maximum, en cartes compactes qui défilent horizontalement. */
export function ChatProductCards({
  products,
  className,
}: ChatProductCardsProps) {
  const shown = products.slice(0, 6);
  if (shown.length === 0) {
    return null;
  }

  return (
    <ul
      aria-label="Produits proposés"
      className={cn(
        'flex snap-x gap-3 overflow-x-auto pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden',
        className,
      )}
    >
      {shown.map((product) => (
        <li key={product.href} className="w-40 shrink-0 snap-start">
          <Link
            href={product.href}
            className="flex h-full flex-col gap-2 rounded-ui border border-line bg-white p-2 outline-brand-teal hover:shadow-md has-[a:focus-visible]:outline-3"
          >
            <div className="size-24 overflow-hidden rounded-ui bg-surface">
              {product.image ? (
                // eslint-disable-next-line @next/next/no-img-element -- images déjà redimensionnées par l'API
                <img
                  src={product.image.urls['400']}
                  alt={product.image.alt}
                  width={96}
                  height={96}
                  loading="lazy"
                  decoding="async"
                  className="size-24 object-cover"
                />
              ) : (
                <ProductImagePlaceholder />
              )}
            </div>
            <p className="line-clamp-2 min-h-10 text-sm font-semibold text-brand-navy">
              {product.name}
            </p>
            <Price
              price={product.price}
              priceMax={product.priceMax}
              size="sm"
              hideBadge
            />
            <StockStatusLabel status={product.stockStatus} size="sm" />
          </Link>
        </li>
      ))}
    </ul>
  );
}
