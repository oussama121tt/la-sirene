'use client';

import { cn } from '@la-sirene/ui/cn';
import { useState } from 'react';

export interface WishlistButtonProps {
  active: boolean;
  onToggle: () => Promise<void>;
  productName: string;
  className?: string;
}

const HEART =
  'M12 20s-7-4.4-7-9.5A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 7 3.5C19 15.6 12 20 12 20Z';

/** Cœur d'ajout à la liste d'envies, avec état pressé. */
export function WishlistButton({
  active,
  onToggle,
  productName,
  className,
}: WishlistButtonProps) {
  const [pending, setPending] = useState(false);

  async function toggle() {
    if (pending) {
      return;
    }
    setPending(true);
    try {
      await onToggle();
    } finally {
      setPending(false);
    }
  }

  return (
    <button
      type="button"
      aria-pressed={active}
      aria-busy={pending || undefined}
      aria-label={
        active
          ? `Retirer ${productName} de ma liste d’envies`
          : `Ajouter ${productName} à ma liste d’envies`
      }
      disabled={pending}
      onClick={() => void toggle()}
      className={cn(
        'inline-flex size-11 shrink-0 items-center justify-center rounded-ui border border-line bg-white transition-transform duration-150 ease-brand active:scale-90 disabled:opacity-60 motion-reduce:transition-none',
        active ? 'text-brand-orange' : 'text-ink',
        className,
      )}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        fill={active ? 'currentColor' : 'none'}
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="size-6"
      >
        <path d={HEART} />
      </svg>
    </button>
  );
}
