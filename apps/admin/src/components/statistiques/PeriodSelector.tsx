'use client';

import { Input } from '@la-sirene/ui/input';
import { cn } from '@la-sirene/ui/cn';
import { useId, useState } from 'react';
import { PERIOD_LABELS } from '../../lib/statistiques/periods';
import type { Period } from './types';

export interface PeriodRangeValue {
  from: string;
  to: string;
}

export interface PeriodSelectorProps {
  value: Period;
  onChange: (period: Period) => void;
  from?: string;
  to?: string;
  onRangeChange?: (range: PeriodRangeValue) => void;
  className?: string;
}

const PERIODS: Period[] = ['today', '7d', '30d', 'month', 'custom'];
const DAY_MS = 86_400_000;

function rangeError(from: string, to: string): string | null {
  if (from === '' || to === '') {
    return null;
  }
  if (from > to) {
    return 'La date de début doit précéder la date de fin.';
  }
  const days =
    Math.floor(
      (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) /
        DAY_MS,
    ) + 1;
  if (days > 366) {
    return 'La période ne peut pas dépasser 366 jours.';
  }
  return null;
}

/** Choix de la période, avec plage personnalisée bornée à 366 jours. */
export function PeriodSelector({
  value,
  onChange,
  from: initialFrom = '',
  to: initialTo = '',
  onRangeChange,
  className,
}: PeriodSelectorProps) {
  const name = useId();
  const [from, setFrom] = useState(initialFrom);
  const [to, setTo] = useState(initialTo);
  const error = rangeError(from, to);

  function updateFrom(next: string) {
    setFrom(next);
    if (rangeError(next, to) === null && next !== '' && to !== '') {
      onRangeChange?.({ from: next, to });
    }
  }

  function updateTo(next: string) {
    setTo(next);
    if (rangeError(from, next) === null && from !== '' && next !== '') {
      onRangeChange?.({ from, to: next });
    }
  }

  return (
    <div className={cn('min-w-0 space-y-3', className)}>
      <div
        role="radiogroup"
        aria-label="Période"
        // contain:layout — sans quoi Chromium (émulation mobile) élargit la
        // fenêtre visuelle entière à la largeur défilante de cette liste,
        // au lieu de la laisser défiler dans sa propre boîte (constaté avec
        // le test anti-débordement à 320 px).
        className="flex gap-2 overflow-x-auto pb-1 [contain:layout] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {PERIODS.map((period) => {
          const checked = value === period;
          return (
            <label
              key={period}
              className={cn(
                'inline-flex min-h-11 shrink-0 cursor-pointer items-center rounded-full border px-4 text-sm font-semibold transition-colors duration-150 ease-brand focus-within:ring-2 focus-within:ring-brand-teal motion-reduce:transition-none',
                checked
                  ? 'border-brand-navy bg-brand-navy text-white'
                  : 'border-line bg-white text-brand-navy hover:bg-surface',
              )}
            >
              <input
                type="radio"
                name={name}
                value={period}
                checked={checked}
                onChange={() => onChange(period)}
                className="sr-only"
              />
              {PERIOD_LABELS[period]}
            </label>
          );
        })}
      </div>

      {value === 'custom' && (
        <div className="space-y-2">
          <div className="flex flex-col gap-2 sm:flex-row">
            <label className="min-w-0 flex-1 space-y-1 text-sm font-semibold text-ink">
              <span className="block">Du</span>
              <Input
                type="date"
                value={from}
                max={to || undefined}
                onChange={(event) => updateFrom(event.target.value)}
              />
            </label>
            <label className="min-w-0 flex-1 space-y-1 text-sm font-semibold text-ink">
              <span className="block">Au</span>
              <Input
                type="date"
                value={to}
                min={from || undefined}
                onChange={(event) => updateTo(event.target.value)}
              />
            </label>
          </div>
          {error && (
            <p role="alert" className="text-sm font-medium text-brand-orange-dark">
              {error}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
