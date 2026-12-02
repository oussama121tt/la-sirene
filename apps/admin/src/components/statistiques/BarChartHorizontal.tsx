import { cn } from '@la-sirene/ui/cn';
import Link from 'next/link';
import { formatPrice } from '../../lib/money';
import { parseAmount } from '../../lib/statistiques/amount';
import type { RankedItem } from './types';

export interface BarChartHorizontalProps {
  items: RankedItem[];
  /** Montants (défaut) ou nombres. */
  kind?: 'money' | 'count';
  emptyLabel?: string;
  className?: string;
}

function numericValue(item: RankedItem, kind: 'money' | 'count'): number {
  if (kind === 'money') {
    const millimes = parseAmount(item.value);
    return millimes === null ? 0 : Number(millimes);
  }
  const parsed = Number(item.value.replace(/\s/g, '').replace(',', '.'));
  return Number.isFinite(parsed) ? parsed : 0;
}

/** Classement en barres horizontales, dix éléments au maximum. */
export function BarChartHorizontal({
  items,
  kind = 'money',
  emptyLabel = 'Aucune donnée',
  className,
}: BarChartHorizontalProps) {
  const shown = items.slice(0, 10);
  if (shown.length === 0) {
    return (
      <p className={cn('py-4 text-center text-stock-order', className)}>
        {emptyLabel}
      </p>
    );
  }

  const maximum = Math.max(...shown.map((item) => numericValue(item, kind)));
  const label = (item: RankedItem) =>
    kind === 'money' ? formatPrice(item.value) : item.value;

  return (
    <ol aria-label="Classement" className={cn('space-y-3', className)}>
      {shown.map((item) => {
        const percent =
          maximum > 0
            ? Math.max(0, Math.round((numericValue(item, kind) / maximum) * 100))
            : 0;
        return (
          <li
            key={item.label}
            className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1 sm:grid-cols-[minmax(0,14rem)_1fr_auto]"
          >
            <div className="min-w-0">
              {item.href ? (
                <Link
                  href={item.href}
                  className="inline-flex min-h-11 items-center font-semibold text-brand-navy underline-offset-2 hover:underline focus-visible:ring-2 focus-visible:ring-brand-teal"
                >
                  {item.label}
                </Link>
              ) : (
                <p className="flex min-h-11 items-center font-semibold text-ink">
                  {item.label}
                </p>
              )}
              {item.sublabel && (
                <p className="text-xs text-stock-order">{item.sublabel}</p>
              )}
            </div>

            <div
              aria-hidden="true"
              className="col-span-2 h-2 overflow-hidden rounded-full bg-surface sm:col-span-1 sm:col-start-2 sm:row-start-1"
            >
              <div
                className="h-full rounded-full bg-brand-teal"
                style={{ width: `${percent}%` }}
              />
            </div>

            <p className="flex min-h-11 items-center justify-end text-right font-semibold tabular-nums text-brand-navy sm:col-start-3 sm:row-start-1">
              {label(item)}
            </p>
          </li>
        );
      })}
    </ol>
  );
}
