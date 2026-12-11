'use client';

import { buttonVariants } from '@la-sirene/ui/button';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import type { AssociatedData } from '../../lib/api/types';
import { useCart } from '../cart-provider';
import { ProductCard } from '../catalogue/ProductCard';
import { ProductGrid } from '../catalogue/ProductGrid';
import { AddToCartButton, type AddToCartState } from './AddToCartButton';

type Item = AssociatedData['items'][number];

function QuickAdd({ item }: { item: Item }) {
  const { add } = useCart();
  const [state, setState] = useState<AddToCartState>('idle');

  useEffect(() => {
    if (state !== 'added') return;
    const timer = window.setTimeout(() => setState('idle'), 2000);
    return () => window.clearTimeout(timer);
  }, [state]);

  // Plusieurs déclinaisons : il faut choisir sur la fiche.
  if (!item.variantId) {
    return (
      <Link
        href={item.href}
        prefetch={false}
        className={buttonVariants({
          variant: 'secondary',
          fullWidth: true,
          className: 'text-sm',
        })}
      >
        Choisir une option
      </Link>
    );
  }
  return (
    <AddToCartButton
      state={state}
      label="Ajouter"
      className="min-h-11 text-sm"
      onClick={() => {
        add(item.variantId!);
        setState('added');
      }}
    />
  );
}

/** « Souvent achetés ensemble », avec ajout direct au panier. */
export function AssociatedProducts({
  items,
  title = 'Souvent achetés ensemble',
}: {
  items: Item[];
  title?: string;
}) {
  if (items.length === 0) return null;
  return (
    <section aria-label={title} className="space-y-4">
      <h2 className="font-display text-title font-semibold text-brand-navy">
        {title}
      </h2>
      <ProductGrid>
        {items.map(({ variantId: _variantId, ...card }, index) => (
          <li key={card.href} className="flex flex-col gap-2">
            <ProductCard product={card} />
            <QuickAdd item={items[index]} />
          </li>
        ))}
      </ProductGrid>
    </section>
  );
}
