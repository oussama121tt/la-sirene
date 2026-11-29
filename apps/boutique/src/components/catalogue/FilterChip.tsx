'use client';

import { cn } from '@la-sirene/ui/cn';
import { Icon } from './icons';

export interface FilterChipProps {
  label: string;
  onRemove: () => void;
  className?: string;
}

/** Filtre actif, retiré d'un toucher sur la croix. */
export function FilterChip({ label, onRemove, className }: FilterChipProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border border-line bg-white py-0 pr-0 pl-3 text-sm text-ink',
        className,
      )}
    >
      {label}
      <button
        type="button"
        onClick={onRemove}
        aria-label={`Retirer le filtre : ${label}`}
        className="inline-flex size-11 items-center justify-center rounded-full text-stock-order hover:text-brand-navy focus-visible:ring-2 focus-visible:ring-brand-teal"
      >
        <Icon name="close" className="size-4" />
      </button>
    </span>
  );
}
