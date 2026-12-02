'use client';

import { cn } from '@la-sirene/ui/cn';
import { useState } from 'react';
import type { ReviewStatus } from './types';

export interface ModerationFiltersValue {
  status: ReviewStatus | 'ALL';
}

export interface ModerationFiltersProps {
  value: ModerationFiltersValue;
  onChange: (patch: Partial<ModerationFiltersValue>) => void;
  counts?: Partial<Record<ReviewStatus, number>>;
  className?: string;
}

const STATUSES: { key: ReviewStatus | 'ALL'; label: string }[] = [
  { key: 'ALL', label: 'Toutes' },
  { key: 'PENDING', label: 'En attente' },
  { key: 'APPROVED', label: 'Publiées' },
  { key: 'REJECTED', label: 'Refusées' },
];

function StatusPills({
  value,
  counts,
  onChange,
}: {
  value: ModerationFiltersValue['status'];
  counts?: Partial<Record<ReviewStatus, number>>;
  onChange: (status: ReviewStatus | 'ALL') => void;
}) {
  return (
    <div
      role="group"
      aria-label="Statut de la modération"
      className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      {STATUSES.map(({ key, label }) => {
        const count =
          key === 'ALL'
            ? Object.values(counts ?? {}).reduce(
                (total, item) => total + (item ?? 0),
                0,
              )
            : counts?.[key];
        const checked = value === key;
        return (
          <button
            key={key}
            type="button"
            aria-pressed={checked}
            onClick={() => onChange(key)}
            className={cn(
              'inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border px-3 text-sm font-semibold transition-colors duration-150 ease-brand motion-reduce:transition-none',
              checked
                ? 'border-brand-navy bg-brand-navy text-white'
                : 'border-line bg-white text-brand-navy hover:bg-surface',
            )}
          >
            {label}
            {count !== undefined && (
              <span className="tabular-nums opacity-80">({count})</span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/** Filtres de modération : statut des avis. */
export function ModerationFilters({
  value,
  onChange,
  counts,
  className,
}: ModerationFiltersProps) {
  const [open, setOpen] = useState(false);

  function choose(status: ReviewStatus | 'ALL') {
    onChange({ status });
    setOpen(false);
  }

  return (
    <div className={cn('space-y-3', className)}>
      <StatusPills value={value.status} counts={counts} onChange={choose} />

      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(true)}
        className="inline-flex min-h-11 items-center rounded-ui border border-brand-navy px-4 font-semibold text-brand-navy hover:bg-surface lg:hidden"
      >
        Filtres
      </button>

      {open && (
        <div className="fixed inset-0 z-30 lg:hidden">
          <button
            type="button"
            aria-label="Fermer les filtres"
            onClick={() => setOpen(false)}
            className="absolute inset-0 bg-ink/50"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Filtres des avis"
            onKeyDown={(event) => {
              if (event.key === 'Escape') {
                setOpen(false);
              }
            }}
            className="absolute inset-x-0 bottom-0 max-h-[80dvh] space-y-4 overflow-y-auto rounded-t-ui bg-white p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-heading font-semibold text-brand-navy">
                Filtres
              </h2>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="inline-flex min-h-11 items-center rounded-ui px-3 font-semibold text-brand-navy"
              >
                Fermer
              </button>
            </div>

            <StatusPills
              value={value.status}
              counts={counts}
              onChange={choose}
            />

            <button
              type="button"
              onClick={() => setOpen(false)}
              className="inline-flex min-h-12 w-full items-center justify-center rounded-ui bg-brand-navy px-4 font-semibold text-white"
            >
              Afficher les résultats
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
