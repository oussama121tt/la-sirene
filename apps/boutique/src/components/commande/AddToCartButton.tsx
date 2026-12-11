'use client';

import { cn } from '@la-sirene/ui/cn';
import { CheckIcon } from './icons';
import './animations.css';

export type AddToCartState = 'idle' | 'loading' | 'added' | 'disabled';

export interface AddToCartButtonProps {
  state: AddToCartState;
  onClick: () => void;
  label?: string;
  disabledLabel?: string;
  className?: string;
}

/** Bouton d'ajout au panier, sur toute la largeur, 52 px de haut. */
export function AddToCartButton({
  state,
  onClick,
  label = 'Ajouter au panier',
  disabledLabel = 'Indisponible',
  className,
}: AddToCartButtonProps) {
  const loading = state === 'loading';
  const added = state === 'added';
  const unavailable = state === 'disabled';

  return (
    <button
      type="button"
      // « Ajouté » : un deuxième appui rapide n'ajoute rien (la quantité se
      // règle dans le panier). aria-disabled garde le focus sur le bouton.
      onClick={() => {
        if (!added) onClick();
      }}
      disabled={loading || unavailable}
      aria-disabled={added || undefined}
      aria-busy={loading || undefined}
      className={cn(
        'inline-flex min-h-13 w-full items-center justify-center gap-2 rounded-ui px-4 py-2 text-base font-semibold text-white transition-[transform,opacity] duration-200 ease-brand active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-brand-teal motion-reduce:transition-none',
        unavailable
          ? 'cursor-not-allowed bg-stock-order'
          : 'bg-brand-orange-dark hover:opacity-90',
        className,
      )}
    >
      {loading && (
        <span
          aria-hidden="true"
          className="size-5 animate-spin rounded-full border-2 border-white border-r-transparent motion-reduce:animate-none"
        />
      )}
      {added && (
        <span className="commande-check-pop inline-flex">
          <CheckIcon className="size-5" />
        </span>
      )}
      <span>{unavailable ? disabledLabel : added ? 'Ajouté au panier' : label}</span>
    </button>
  );
}
