'use client';

import { Input } from '@la-sirene/ui/input';
import { cn } from '@la-sirene/ui/cn';
import { useState } from 'react';
import { ORDER_STATUS_LABELS } from '../../lib/commandes/transitions';
import { CONTROL } from '../field';
import type { AdminOrderStatus } from './types';

export type OrdersPeriod = 'all' | 'today' | '7d' | '30d';

export interface OrdersFilterValue {
  search: string;
  status: AdminOrderStatus | 'ALL';
  period: OrdersPeriod;
  governorate: string;
}

export interface OrdersFiltersProps {
  value: OrdersFilterValue;
  onChange: (patch: Partial<OrdersFilterValue>) => void;
  counts?: Partial<Record<AdminOrderStatus, number>>;
  governorates: string[];
  className?: string;
}

const STATUSES = Object.keys(ORDER_STATUS_LABELS) as AdminOrderStatus[];

const PERIODS: { value: OrdersPeriod; label: string }[] = [
  { value: 'all', label: 'Toutes les périodes' },
  { value: 'today', label: 'Aujourd’hui' },
  { value: '7d', label: '7 derniers jours' },
  { value: '30d', label: '30 derniers jours' },
];

function StatusPills({
  value,
  counts,
  onChange,
}: {
  value: OrdersFilterValue['status'];
  counts?: Partial<Record<AdminOrderStatus, number>>;
  onChange: (status: AdminOrderStatus | 'ALL') => void;
}) {
  const entries: { key: AdminOrderStatus | 'ALL'; label: string }[] = [
    { key: 'ALL', label: 'Toutes' },
    ...STATUSES.map((status) => ({
      key: status,
      label: ORDER_STATUS_LABELS[status],
    })),
  ];

  return (
    <div
      role="group"
      aria-label="Statut de la commande"
      className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      {entries.map(({ key, label }) => {
        const checked = value === key;
        const count =
          key === 'ALL'
            ? Object.values(counts ?? {}).reduce(
                (total, item) => total + (item ?? 0),
                0,
              )
            : counts?.[key];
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

/** Recherche et filtres : barre en haut sur ordinateur, panneau du bas ailleurs. */
export function OrdersFilters({
  value,
  onChange,
  counts,
  governorates,
  className,
}: OrdersFiltersProps) {
  const [open, setOpen] = useState(false);

  const period = (
    <label className="min-w-0 space-y-1 text-sm font-semibold text-ink">
      <span className="block">Période</span>
      <select
        value={value.period}
        onChange={(event) =>
          onChange({ period: event.target.value as OrdersPeriod })
        }
        className={cn(CONTROL, 'min-h-11')}
      >
        {PERIODS.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );

  const governorate = (
    <label className="min-w-0 space-y-1 text-sm font-semibold text-ink">
      <span className="block">Gouvernorat</span>
      <select
        value={value.governorate}
        onChange={(event) => onChange({ governorate: event.target.value })}
        className={cn(CONTROL, 'min-h-11')}
      >
        <option value="">Tous les gouvernorats</option>
        {governorates.map((item) => (
          <option key={item} value={item}>
            {item}
          </option>
        ))}
      </select>
    </label>
  );

  return (
    <div className={cn('space-y-3', className)}>
      <div className="flex items-end gap-2">
        <label className="min-w-0 flex-1 space-y-1 text-sm font-semibold text-ink">
          <span className="block">Rechercher</span>
          <Input
            type="search"
            value={value.search}
            placeholder="Numéro, nom ou téléphone"
            onChange={(event) => onChange({ search: event.target.value })}
          />
        </label>

        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen(true)}
          className="inline-flex min-h-11 items-center rounded-ui border border-brand-navy px-4 font-semibold text-brand-navy hover:bg-surface lg:hidden"
        >
          Filtres
        </button>

        <div className="hidden min-w-0 gap-3 lg:flex">
          {period}
          {governorate}
        </div>
      </div>

      <div className="hidden lg:block">
        <StatusPills
          value={value.status}
          counts={counts}
          onChange={(status) => onChange({ status })}
        />
      </div>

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
            aria-label="Filtres des commandes"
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
              onChange={(status) => onChange({ status })}
            />

            <div className="grid gap-3 sm:grid-cols-2">
              {period}
              {governorate}
            </div>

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
