'use client';

import { cn } from '@la-sirene/ui/cn';
import { useState } from 'react';
import { formatPrice } from '../../lib/money';
import { parseAmount } from '../../lib/statistiques/amount';
import type { RankedItem } from './types';

export interface GovernorateTableProps {
  items: RankedItem[];
  emptyLabel?: string;
  className?: string;
}

type SortKey = 'value' | 'quantity';

function amountOf(item: RankedItem): bigint {
  return parseAmount(item.value) ?? 0n;
}

/** Ventes par gouvernorat, triables par montant ou nombre de commandes. */
export function GovernorateTable({
  items,
  emptyLabel = 'Aucune vente par gouvernorat',
  className,
}: GovernorateTableProps) {
  const [sort, setSort] = useState<SortKey>('value');
  const [descending, setDescending] = useState(true);

  if (items.length === 0) {
    return (
      <p className={cn('py-4 text-center text-stock-order', className)}>
        {emptyLabel}
      </p>
    );
  }

  const maximum = items.reduce((max, item) => {
    const value = amountOf(item);
    return value > max ? value : max;
  }, 0n);

  const sorted = [...items].sort((a, b) => {
    const left = sort === 'value' ? amountOf(a) : BigInt(a.quantity ?? 0);
    const right = sort === 'value' ? amountOf(b) : BigInt(b.quantity ?? 0);
    const order = left < right ? -1 : left > right ? 1 : 0;
    return descending ? -order : order;
  });

  function choose(key: SortKey) {
    if (sort === key) {
      setDescending((value) => !value);
    } else {
      setSort(key);
      setDescending(true);
    }
  }

  const ariaSort = (
    key: SortKey,
  ): 'ascending' | 'descending' | 'none' =>
    sort === key ? (descending ? 'descending' : 'ascending') : 'none';

  const header = (key: SortKey, label: string, align = 'right') => (
    <th
      scope="col"
      aria-sort={ariaSort(key)}
      className={cn('py-2 font-semibold', align === 'right' && 'text-right')}
    >
      <button
        type="button"
        onClick={() => choose(key)}
        className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-brand-navy hover:opacity-70 focus-visible:ring-2 focus-visible:ring-brand-teal"
      >
        {label}
        <span aria-hidden="true" className="text-xs text-stock-order">
          {sort === key ? (descending ? '▾' : '▴') : '↕'}
        </span>
      </button>
    </th>
  );

  return (
    <div className={cn('overflow-x-auto', className)}>
      <table className="w-full text-left text-sm">
        <caption className="sr-only">Ventes par gouvernorat</caption>
        <thead>
          <tr className="border-b border-line text-stock-order">
            <th scope="col" className="py-2 pr-3 font-semibold">
              Gouvernorat
            </th>
            {header('quantity', 'Commandes')}
            {header('value', 'Montant')}
          </tr>
        </thead>
        <tbody>
          {sorted.map((item) => {
            const percent =
              maximum > 0n
                ? Number((amountOf(item) * 100n) / maximum)
                : 0;
            return (
              <tr key={item.label} className="border-b border-line/60">
                <th scope="row" className="min-w-0 py-2 pr-3 font-normal">
                  <span className="block font-semibold text-ink">
                    {item.label}
                  </span>
                  <span
                    aria-hidden="true"
                    className="mt-1 block h-1.5 overflow-hidden rounded-full bg-surface"
                  >
                    <span
                      className="block h-full rounded-full bg-brand-teal"
                      style={{ width: `${percent}%` }}
                    />
                  </span>
                </th>
                <td className="py-2 text-right tabular-nums">
                  {item.quantity ?? 0}
                </td>
                <td className="py-2 text-right font-semibold whitespace-nowrap tabular-nums text-brand-navy">
                  {formatPrice(item.value)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
