import { Skeleton } from '@la-sirene/ui/skeleton';
import { cn } from '@la-sirene/ui/cn';
import { formatPrice } from '../../lib/money';
import { parseAmount } from '../../lib/statistiques/amount';
import { percentChange, type Change } from '../../lib/statistiques/delta';
import type { Kpi } from './types';

export interface KpiCardProps {
  kpi: Kpi;
  loading?: boolean;
  className?: string;
}

function formatValue(kpi: Kpi): string {
  if (kpi.kind === 'money') {
    return formatPrice(kpi.value);
  }
  if (kpi.kind === 'percent') {
    return `${kpi.value.replace('.', ',')} %`;
  }
  return kpi.value;
}

function changeFor(kpi: Kpi): Change | null {
  if (kpi.previous === null || kpi.previous === undefined || kpi.previous === '') {
    return null;
  }
  const current = parseAmount(kpi.value);
  const previous = parseAmount(kpi.previous);
  if (current === null || previous === null) {
    return null;
  }
  return percentChange(current, previous);
}

function formatPercent(percent: number): string {
  return String(Math.abs(percent)).replace('.', ',');
}

function Arrow({ direction }: { direction: Change['direction'] }) {
  if (direction === 'flat') {
    return null;
  }
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 16 16"
      className="size-3.5"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {direction === 'up' ? (
        <path d="M8 13V3M3.5 7.5 8 3l4.5 4.5" />
      ) : (
        <path d="M8 3v10M3.5 8.5 8 13l4.5-4.5" />
      )}
    </svg>
  );
}

/** Indicateur clé, avec sa variation par rapport à la période précédente. */
export function KpiCard({ kpi, loading = false, className }: KpiCardProps) {
  const change = changeFor(kpi);
  const variation =
    change?.direction === 'up'
      ? `en hausse de ${formatPercent(change.percent)} %`
      : change?.direction === 'down'
        ? `en baisse de ${formatPercent(change.percent)} %`
        : 'stable';

  return (
    <article
      aria-busy={loading || undefined}
      className={cn(
        'min-w-0 rounded-ui border border-line bg-white p-4',
        className,
      )}
    >
      <p className="text-sm font-semibold text-stock-order">{kpi.label}</p>

      {loading ? (
        <div className="mt-2 space-y-2">
          <span className="sr-only">Chargement…</span>
          <Skeleton className="h-7 w-24" />
          <Skeleton className="h-4 w-20" />
        </div>
      ) : (
        <>
          <p className="mt-1 font-display text-2xl font-bold tabular-nums text-brand-navy">
            {formatValue(kpi)}
          </p>

          {change && (
            <p
              className={cn(
                'mt-1 flex items-center gap-1 text-sm font-semibold tabular-nums',
                change.direction === 'up' && 'text-stock-available',
                change.direction === 'down' && 'text-brand-orange-dark',
                change.direction === 'flat' && 'text-stock-order',
              )}
            >
              <Arrow direction={change.direction} />
              <span aria-hidden="true">
                {change.direction === 'up' && '+'}
                {change.direction === 'down' && '−'}
                {change.direction === 'flat'
                  ? '='
                  : `${formatPercent(change.percent)} %`}
              </span>
              <span className="sr-only">
                {variation} par rapport à la période précédente
              </span>
            </p>
          )}

          {kpi.hint && (
            <p className="mt-1 text-xs text-stock-order">{kpi.hint}</p>
          )}
        </>
      )}
    </article>
  );
}
