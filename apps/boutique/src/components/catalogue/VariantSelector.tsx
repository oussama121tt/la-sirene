'use client';

import { cn } from '@la-sirene/ui/cn';
import { useRef, type KeyboardEvent } from 'react';
import type { StockStatus } from './types';

export interface VariantOption {
  id: string;
  label: string;
  stockStatus: StockStatus;
  /** Aucune variante avec les autres choix : la valeur n'est pas proposée. */
  disabled?: boolean;
}

export interface VariantSelectorProps {
  /** Nom de la caractéristique, par exemple « Longueur ». */
  label: string;
  options: VariantOption[];
  value: string | null;
  onChange: (id: string) => void;
  className?: string;
}

const NAVIGATION_KEYS = [
  'ArrowRight',
  'ArrowDown',
  'ArrowLeft',
  'ArrowUp',
  'Home',
  'End',
];

/** Choix d'une variante : pastilles accessibles au clavier (roving tabindex). */
export function VariantSelector({
  label,
  options,
  value,
  onChange,
  className,
}: VariantSelectorProps) {
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const selected = options.find((option) => option.id === value) ?? null;

  function onKeyDown(
    event: KeyboardEvent<HTMLButtonElement>,
    position: number,
  ) {
    if (!NAVIGATION_KEYS.includes(event.key)) {
      return;
    }
    event.preventDefault();
    // Les valeurs désactivées sont sautées.
    const enabled = options
      .map((option, index) => (option.disabled ? -1 : index))
      .filter((index) => index >= 0);
    if (enabled.length === 0) {
      return;
    }
    const at = Math.max(0, enabled.indexOf(position));
    let next: number;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      next = enabled[(at + 1) % enabled.length];
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      next = enabled[(at - 1 + enabled.length) % enabled.length];
    } else if (event.key === 'Home') {
      next = enabled[0];
    } else {
      next = enabled[enabled.length - 1];
    }
    onChange(options[next].id);
    buttons.current[next]?.focus();
  }

  return (
    <div className={cn('min-w-0', className)}>
      <p className="mb-2 text-sm text-stock-order">
        {label}
        {selected && (
          <>
            {' : '}
            <strong className="font-semibold text-ink">{selected.label}</strong>
          </>
        )}
      </p>

      <div
        role="radiogroup"
        aria-label={label}
        className="flex flex-wrap gap-2"
      >
        {options.map((option, position) => {
          const checked = option.id === value;
          const outOfStock = option.stockStatus === 'OUT_OF_STOCK';
          const disabled = option.disabled === true;
          // Toujours une option atteignable au clavier, même si la valeur reçue
          // ne correspond à aucune.
          const focusable = checked || (selected === null && position === 0);

          return (
            <button
              key={option.id}
              ref={(node) => {
                buttons.current[position] = node;
              }}
              type="button"
              role="radio"
              aria-checked={checked}
              tabIndex={focusable ? 0 : -1}
              disabled={disabled}
              onClick={() => onChange(option.id)}
              onKeyDown={(event) => onKeyDown(event, position)}
              className={cn(
                'inline-flex min-h-11 items-center justify-center rounded-ui border-2 px-3 py-2 text-sm font-semibold transition-[transform,opacity] duration-150 ease-brand focus-visible:ring-2 focus-visible:ring-brand-teal motion-reduce:transition-none',
                checked
                  ? 'border-brand-navy bg-brand-navy/5 text-brand-navy'
                  : 'border-line bg-white text-ink hover:border-brand-navy',
                outOfStock && 'text-stock-order line-through',
                disabled && 'border-dashed text-stock-order opacity-50',
              )}
            >
              {option.label}
              {outOfStock && (
                <span className="sr-only"> (rupture de stock)</span>
              )}
              {disabled && (
                <span className="sr-only"> (combinaison indisponible)</span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
