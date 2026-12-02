'use client';

import { cn } from '@la-sirene/ui/cn';
import { useEffect, useState } from 'react';

export interface QuantityStepperProps {
  value: number;
  /** 1 par défaut. */
  min?: number;
  max: number;
  onChange: (value: number) => void;
  disabled?: boolean;
  /** Sert au libellé accessible du champ. */
  productName: string;
  className?: string;
}

/** Sélecteur de quantité borné, utilisable au clavier et au doigt. */
export function QuantityStepper({
  value,
  min = 1,
  max,
  onChange,
  disabled = false,
  productName,
  className,
}: QuantityStepperProps) {
  const [draft, setDraft] = useState(String(value));

  // La valeur vient du parent : on recale la saisie après chaque changement.
  useEffect(() => {
    setDraft(String(value));
  }, [value]);

  const clamp = (quantity: number) =>
    Math.min(max, Math.max(min, quantity));

  function commit() {
    const parsed = Number.parseInt(draft, 10);
    const next = Number.isNaN(parsed) ? value : clamp(parsed);
    setDraft(String(next));
    if (next !== value) {
      onChange(next);
    }
  }

  const atMax = value >= max;

  return (
    <div className={cn('flex flex-col items-start gap-1', className)}>
      <div className="flex items-center gap-1">
        <button
          type="button"
          aria-label="Diminuer la quantité"
          disabled={disabled || value <= min}
          onClick={() => onChange(clamp(value - 1))}
          className="flex size-11 shrink-0 items-center justify-center rounded-ui border border-line bg-white text-lg font-semibold text-brand-navy transition-transform duration-150 ease-brand active:scale-95 focus-visible:ring-2 focus-visible:ring-brand-teal disabled:opacity-40 motion-reduce:transition-none"
        >
          <span aria-hidden="true">−</span>
        </button>
        <input
          type="text"
          inputMode="numeric"
          autoComplete="off"
          pattern="[0-9]*"
          aria-label={`Quantité de ${productName}`}
          value={draft}
          disabled={disabled}
          onChange={(event) =>
            setDraft(event.target.value.replace(/\D/g, ''))
          }
          onBlur={commit}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault();
              // Le blur déclenche la validation de la saisie.
              event.currentTarget.blur();
            }
          }}
          className="h-11 w-12 min-w-0 rounded-ui border border-line bg-white text-center text-base font-semibold text-ink disabled:opacity-60"
        />
        <button
          type="button"
          aria-label="Augmenter la quantité"
          disabled={disabled || atMax}
          onClick={() => onChange(clamp(value + 1))}
          className="flex size-11 shrink-0 items-center justify-center rounded-ui border border-line bg-white text-lg font-semibold text-brand-navy transition-transform duration-150 ease-brand active:scale-95 focus-visible:ring-2 focus-visible:ring-brand-teal disabled:opacity-40 motion-reduce:transition-none"
        >
          <span aria-hidden="true">+</span>
        </button>
      </div>
      <p aria-live="polite" className="min-h-4 text-xs text-stock-order">
        {atMax ? 'Stock maximum atteint' : ''}
      </p>
    </div>
  );
}
