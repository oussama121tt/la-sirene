'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { buttonVariants } from '@la-sirene/ui/button';
import { cn } from '@la-sirene/ui/cn';
import { errorMessage } from '../../lib/error-message';
import { ordersApi } from '../../lib/commandes/api';
import { statsApi, type StatsReport } from '../../lib/statistiques/api';
import { formatPrice, toMillimes } from '../../lib/money';
import { Alert } from '../alert';
import { BarChartHorizontal } from './BarChartHorizontal';
import { ChartCard } from './ChartCard';
import { GovernorateTable } from './GovernorateTable';
import { KpiGrid } from './KpiGrid';
import { LowStockWidget, type LowStockItem } from './LowStockWidget';
import { PeriodSelector, type PeriodRangeValue } from './PeriodSelector';
import { SalesLineChart } from './SalesLineChart';
import { TopProductsTable } from './TopProductsTable';
import { periodRange } from '../../lib/statistiques/periods';
import type { Kpi, Period } from './types';

export interface StatsPanelProps {
  /** EMPLOYE ne voit jamais la marge ni la valeur du stock (décidé côté API,
   *  répété ici pour ne jamais essayer d'afficher un champ absent). */
  role: 'ADMIN' | 'EMPLOYE';
}

function kpisFrom(report: StatsReport, role: 'ADMIN' | 'EMPLOYE'): Kpi[] {
  const previous = report.previousTotals;
  const kpis: Kpi[] = [
    {
      label: 'Chiffre d’affaires',
      value: formatPrice(report.totals.revenue),
      kind: 'money',
      previous: previous ? formatPrice(previous.revenue) : null,
    },
    {
      label: 'Commandes',
      value: String(report.totals.orderCount),
      kind: 'count',
      previous: previous ? String(previous.orderCount) : null,
    },
    {
      label: 'Panier moyen',
      value: formatPrice(average(report.totals.revenue, report.totals.orderCount)),
      kind: 'money',
      previous: previous
        ? formatPrice(average(previous.revenue, previous.orderCount))
        : null,
    },
    {
      label: 'Articles vendus',
      value: String(report.totals.itemsSold),
      kind: 'count',
      previous: previous ? String(previous.itemsSold) : null,
    },
  ];
  if (report.cancellationRate !== null) {
    kpis.push({
      label: 'Taux d’annulation',
      value: `${String(report.cancellationRate).replace('.', ',')} %`,
      kind: 'percent',
    });
  }
  if (role === 'ADMIN' && report.margin !== undefined) {
    kpis.push({
      label: 'Marge',
      value: formatPrice(report.margin),
      kind: 'money',
      hint:
        report.marginExcludedItems && report.marginExcludedItems > 0
          ? `${report.marginExcludedItems} article(s) sans prix d’achat, non comptés`
          : undefined,
    });
  }
  if (role === 'ADMIN' && report.stockValue !== undefined) {
    kpis.push({
      label: 'Valeur du stock',
      value: formatPrice(report.stockValue),
      kind: 'money',
      hint: 'Au prix d’achat, à l’instant présent',
    });
  }
  return kpis;
}

/** Panier moyen, en dinars (chaîne décimale), sans nombre à virgule flottante. */
function average(revenue: string, orderCount: number): string {
  if (orderCount === 0) return '0';
  const millimes = (toMillimes(revenue) ?? 0n) / BigInt(orderCount);
  return `${millimes / 1000n}.${String(millimes % 1000n).padStart(3, '0')}`;
}

export function StatsPanel({ role }: StatsPanelProps) {
  const [period, setPeriod] = useState<Period>('7d');
  const [customRange, setCustomRange] = useState<PeriodRangeValue | null>(null);
  const [report, setReport] = useState<StatsReport | null>(null);
  const [lowStock, setLowStock] = useState<LowStockItem[]>([]);
  const [pendingCount, setPendingCount] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const range =
    period === 'custom'
      ? customRange
        ? { ...customRange, previousFrom: undefined, previousTo: undefined }
        : null
      : periodRange(period, new Date());

  const load = useCallback(async () => {
    if (!range) return;
    try {
      const result = await statsApi.report(range);
      setReport(result);
      setError(null);
    } catch (cause) {
      setError(errorMessage(cause));
    }
  }, [period, customRange]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    void statsApi.lowStock().then(setLowStock).catch(() => undefined);
    void ordersApi
      .list({ search: '', status: 'PENDING', period: 'all', governorate: '' }, 1)
      .then((page) => setPendingCount(page.total))
      .catch(() => undefined);
  }, []);

  return (
    <div className="space-y-6">
      {pendingCount !== null && pendingCount > 0 && (
        <Link
          href="/commandes?status=PENDING"
          className={cn(
            buttonVariants({ variant: 'secondary', fullWidth: true }),
            'h-auto justify-between gap-3 text-left',
          )}
        >
          <span className="min-w-0 flex-1">
            {pendingCount} commande{pendingCount > 1 ? 's' : ''} en attente de
            confirmation
          </span>
          <span aria-hidden="true" className="shrink-0">
            →
          </span>
        </Link>
      )}

      <PeriodSelector
        value={period}
        onChange={setPeriod}
        onRangeChange={setCustomRange}
        className="max-w-full"
      />

      {error && <Alert tone="error">{error}</Alert>}

      {report && (
        <>
          <KpiGrid kpis={kpisFrom(report, role)} />

          <ChartCard
            title="Ventes"
            action={
              range && (
                <a
                  href={statsApi.exportUrl(range)}
                  className="text-sm font-semibold text-brand-teal underline"
                >
                  Exporter en Excel
                </a>
              )
            }
          >
            <SalesLineChart
              points={report.series}
              previous={report.previousSeries}
              label="Chiffre d’affaires"
            />
          </ChartCard>

          <ChartCard title="Meilleures ventes">
            <TopProductsTable items={report.topProducts} />
          </ChartCard>

          <div className="grid gap-6 lg:grid-cols-2">
            <ChartCard title="Par gouvernorat">
              <GovernorateTable items={report.byGovernorate} />
            </ChartCard>
            <ChartCard title="Par marque">
              <BarChartHorizontal items={report.byBrand} />
            </ChartCard>
          </div>

          <ChartCard title="Par famille">
            <BarChartHorizontal items={report.byFamily} />
          </ChartCard>

          {report.coupons.length > 0 && (
            <ChartCard title="Codes promo utilisés">
              <BarChartHorizontal items={report.coupons} kind="count" />
            </ChartCard>
          )}
        </>
      )}

      <ChartCard title="Stock bas">
        <LowStockWidget items={lowStock} allHref="/stock?lowStock=true" />
      </ChartCard>
    </div>
  );
}
