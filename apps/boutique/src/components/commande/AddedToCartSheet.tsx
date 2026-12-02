'use client';

import { Button, buttonVariants } from '@la-sirene/ui/button';
import { cn } from '@la-sirene/ui/cn';
import Link from 'next/link';
import { useEffect, useRef } from 'react';
import { formatPrice } from '../../lib/price';
import { lineTotal } from '../../lib/commande/cart-math';
import { ProductImagePlaceholder } from '../catalogue/ProductCard';
import { CheckIcon } from './icons';
import type { CartLine } from './types';
import './animations.css';

export interface AddedToCartSheetProps {
  open: boolean;
  onClose: () => void;
  line: CartLine;
  cartCount: number;
}

/**
 * Confirmation d'ajout : panneau qui monte du bas sur mobile, centré sur
 * ordinateur. <dialog> natif pour le piège de focus et la fermeture par Échap.
 */
export function AddedToCartSheet({
  open,
  onClose,
  line,
  cartCount,
}: AddedToCartSheetProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const cartLink = useRef<HTMLAnchorElement>(null);
  const previouslyFocused = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const element = dialog.current;
    if (!element) {
      return;
    }
    if (open && !element.open) {
      previouslyFocused.current =
        document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null;
      element.showModal();
      cartLink.current?.focus();
    } else if (!open && element.open) {
      element.close();
    }
  }, [open]);

  useEffect(() => {
    if (!open) {
      previouslyFocused.current?.focus();
    }
  }, [open]);

  const close = () => dialog.current?.close();

  return (
    <dialog
      ref={dialog}
      aria-labelledby="ajout-panier-titre"
      onClose={onClose}
      onClick={(event) => {
        // Toucher le fond ferme le panneau.
        if (event.target === event.currentTarget) {
          close();
        }
      }}
      className="fixed inset-x-0 top-auto bottom-0 m-0 max-h-[90dvh] w-full max-w-none overflow-y-auto rounded-t-ui border border-line bg-white px-4 pt-5 pb-[calc(1rem+env(safe-area-inset-bottom))] text-ink backdrop:bg-ink/50 open:animate-slide-up motion-reduce:animate-none sm:inset-0 sm:m-auto sm:max-w-md sm:rounded-ui sm:pb-5"
    >
      <div className="space-y-4">
        <div className="flex items-center gap-3">
          <span className="commande-check-pop flex size-10 shrink-0 items-center justify-center rounded-full bg-stock-available text-white">
            <CheckIcon className="size-5" />
          </span>
          <h2
            id="ajout-panier-titre"
            className="text-heading font-semibold text-brand-navy"
          >
            Ajouté au panier
          </h2>
        </div>

        <div className="flex gap-3">
          <div className="relative size-18 shrink-0 overflow-hidden rounded-ui bg-surface">
            {line.image ? (
              // eslint-disable-next-line @next/next/no-img-element -- images déjà redimensionnées par l'API
              <img
                src={line.image.urls['400']}
                alt={line.image.alt}
                width={line.image.width}
                height={line.image.height}
                className="size-full object-cover"
              />
            ) : (
              <ProductImagePlaceholder />
            )}
          </div>
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <p className="line-clamp-2 font-semibold text-ink">{line.name}</p>
            {line.variantLabel && (
              <p className="text-sm text-stock-order">{line.variantLabel}</p>
            )}
            <p className="text-sm text-stock-order">
              Quantité : {line.quantity}
            </p>
            <p className="font-bold text-brand-navy">
              {formatPrice(lineTotal(line.unitPrice, line.quantity))}
            </p>
          </div>
        </div>

        <p className="text-sm text-stock-order">
          Panier : {cartCount} article{cartCount > 1 ? 's' : ''}
        </p>

        <div className="flex flex-col gap-2">
          <Link
            ref={cartLink}
            href="/panier"
            className={cn(
              buttonVariants({ fullWidth: true }),
              'bg-brand-orange-dark hover:opacity-90 focus-visible:ring-2 focus-visible:ring-brand-teal',
            )}
          >
            Voir le panier
          </Link>
          <Button variant="secondary" fullWidth onClick={close}>
            Continuer mes achats
          </Button>
        </div>
      </div>
    </dialog>
  );
}
