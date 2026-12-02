'use client';

import { cn } from '@la-sirene/ui/cn';
import Link from 'next/link';
import { ProductCard } from '../catalogue/ProductCard';
import { ProductGrid } from '../catalogue/ProductGrid';
import { WishlistButton } from './WishlistButton';
import type { WishlistItem } from './types';

export interface WishlistGridProps {
  items: WishlistItem[];
  onRemove: (id: string) => void;
  className?: string;
}

/** Liste d'envies : cartes produit et retrait direct. */
export function WishlistGrid({ items, onRemove, className }: WishlistGridProps) {
  if (items.length === 0) {
    return (
      <div
        className={cn(
          'space-y-3 rounded-ui border border-line bg-white p-6 text-center',
          className,
        )}
      >
        <p className="font-display text-heading font-semibold text-brand-navy">
          Votre liste d’envies est vide
        </p>
        <p className="text-sm text-stock-order">
          Enregistrez les produits qui vous intéressent pour les retrouver ici.
        </p>
        <Link
          href="/"
          className="inline-flex min-h-11 items-center rounded-ui px-3 font-semibold text-brand-teal underline focus-visible:ring-2 focus-visible:ring-brand-teal"
        >
          Découvrir les produits
        </Link>
      </div>
    );
  }

  return (
    <div className={cn('space-y-3', className)}>
      <ProductGrid>
        {items.map((item) => (
          <li key={item.id} className="flex min-w-0 flex-col gap-2">
            <ProductCard product={item} className="flex-1" />
            <div className="flex items-center justify-center">
              <WishlistButton
                active
                productName={item.name}
                onToggle={async () => {
                  onRemove(item.id);
                }}
              />
            </div>
          </li>
        ))}
      </ProductGrid>
    </div>
  );
}
