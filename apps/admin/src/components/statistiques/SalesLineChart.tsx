'use client';

import { cn } from '@la-sirene/ui/cn';
import { useRef, useState, type KeyboardEvent } from 'react';
import { formatMillimes } from '../../lib/money';
import { abbreviateAmount } from '../../lib/statistiques/abbreviate';
import { amountToDinarText, parseAmount } from '../../lib/statistiques/amount';
import { percentChange } from '../../lib/statistiques/delta';
import { formatDayShort } from '../../lib/statistiques/periods';
import { niceTicks } from '../../lib/statistiques/ticks';
import type { SeriesPoint } from './types';

export interface SalesLineChartProps {
  points: SeriesPoint[];
  /** Même durée que la période affichée, en gris pointillé. */
  previous?: SeriesPoint[];
  /** Début du résumé accessible : « Ventes », « Chiffre d’affaires »… */
  label?: string;
  className?: string;
}

interface PlotPoint {
  date: string;
  millimes: bigint;
  x: number;
  y: number;
}

const WIDTH = 600;
const HEIGHT = 240;
const PADDING = { left: 62, right: 12, top: 12, bottom: 30 };
const PLOT_WIDTH = WIDTH - PADDING.left - PADDING.right;
const PLOT_HEIGHT = HEIGHT - PADDING.top - PADDING.bottom;

function formatPercent(percent: number): string {
  return String(Math.abs(percent)).replace('.', ',');
}

function sum(points: { millimes: bigint }[]): bigint {
  return points.reduce((total, point) => total + point.millimes, 0n);
}

/** Courbe des ventes, période précédente facultative et tableau équivalent. */
export function SalesLineChart({
  points,
  previous = [],
  label = 'Ventes',
  className,
}: SalesLineChartProps) {
  const [selected, setSelected] = useState<number | null>(null);
  const [showTable, setShowTable] = useState(false);
  const dots = useRef<(SVGCircleElement | null)[]>([]);

  if (points.length === 0) {
    return (
      <div
        role="status"
        className={cn(
          'rounded-ui border border-dashed border-line p-6 text-center text-stock-order',
          className,
        )}
      >
        Aucune vente sur cette période
      </div>
    );
  }

  const current = points.map((point) => ({
    date: point.date,
    millimes: parseAmount(point.value) ?? 0n,
  }));
  const before = previous.map((point) => ({
    date: point.date,
    millimes: parseAmount(point.value) ?? 0n,
  }));

  const maximum = [...current, ...before].reduce(
    (max, point) => (point.millimes > max ? point.millimes : max),
    0n,
  );
  const ticks = niceTicks(maximum, 4);
  const top = ticks[ticks.length - 1] > 0n ? ticks[ticks.length - 1] : 1n;

  const plot = (series: { date: string; millimes: bigint }[]): PlotPoint[] =>
    series.map((point, index) => {
      const x =
        series.length === 1
          ? PADDING.left + PLOT_WIDTH / 2
          : PADDING.left + (index * PLOT_WIDTH) / (series.length - 1);
      const ratio = Number(point.millimes) / Number(top);
      const y = PADDING.top + PLOT_HEIGHT - ratio * PLOT_HEIGHT;
      return { ...point, x, y };
    });

  const currentPlot = plot(current);
  const beforePlot = plot(before);
  const path = (series: PlotPoint[]) =>
    series
      .map(
        (point, index) =>
          `${index === 0 ? 'M' : 'L'}${point.x.toFixed(1)} ${point.y.toFixed(1)}`,
      )
      .join(' ');

  const total = sum(current);
  const previousTotal = sum(before);
  const change =
    before.length > 0 ? percentChange(total, previousTotal) : null;
  const summary = change
    ? change.direction === 'flat'
      ? `${label} : ${formatMillimes(total.toString())}, stable`
      : `${label} : ${formatMillimes(total.toString())}, en ${
          change.direction === 'up' ? 'hausse' : 'baisse'
        } de ${formatPercent(change.percent)} %`
    : `${label} : ${formatMillimes(total.toString())}`;

  const xLabels = [...new Set([0, Math.floor((points.length - 1) / 2), points.length - 1])];

  function onKeyDown(event: KeyboardEvent<SVGCircleElement>, index: number) {
    if (
      !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)
    ) {
      return;
    }
    event.preventDefault();
    const last = current.length - 1;
    const next =
      event.key === 'Home'
        ? 0
        : event.key === 'End'
          ? last
          : event.key === 'ArrowRight'
            ? Math.min(last, index + 1)
            : Math.max(0, index - 1);
    setSelected(next);
    dots.current[next]?.focus();
  }

  const active = selected === null ? null : current[selected];

  return (
    <figure className={cn('min-w-0', className)}>
      <div
        aria-live="polite"
        className="flex min-h-6 items-center text-sm tabular-nums"
      >
        {active ? (
          <p className="font-semibold text-brand-navy">
            {formatDayShort(active.date)} ·{' '}
            {formatMillimes(active.millimes.toString())}
          </p>
        ) : (
          <p className="text-stock-order">
            Survolez ou touchez un point pour voir le détail.
          </p>
        )}
      </div>

      <svg
        role="img"
        aria-label={summary}
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        className="block h-auto w-full overflow-visible"
      >
        {ticks.map((tick) => {
          const y =
            PADDING.top +
            PLOT_HEIGHT -
            (Number(tick) / Number(top)) * PLOT_HEIGHT;
          return (
            <g key={tick.toString()} aria-hidden="true">
              <line
                x1={PADDING.left}
                x2={WIDTH - PADDING.right}
                y1={y}
                y2={y}
                className="stroke-line"
                strokeWidth="1"
              />
              <text
                x={PADDING.left - 8}
                y={y + 4}
                textAnchor="end"
                className="fill-stock-order text-[11px] tabular-nums"
              >
                {abbreviateAmount(amountToDinarText(tick))}
              </text>
            </g>
          );
        })}

        {xLabels.map((index) => (
          <text
            key={index}
            x={currentPlot[index].x}
            y={HEIGHT - 8}
            textAnchor={
              index === 0
                ? 'start'
                : index === points.length - 1
                  ? 'end'
                  : 'middle'
            }
            aria-hidden="true"
            className="fill-stock-order text-[11px]"
          >
            {formatDayShort(points[index].date)}
          </text>
        ))}

        {beforePlot.length > 0 && (
          <path
            d={path(beforePlot)}
            fill="none"
            className="stroke-line"
            strokeWidth="2"
            strokeDasharray="5 4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        <path
          d={path(currentPlot)}
          fill="none"
          className="stroke-brand-navy"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {currentPlot.map((point, index) => (
          <g key={point.date}>
            <circle
              ref={(node) => {
                dots.current[index] = node;
              }}
              data-point={index}
              cx={point.x}
              cy={point.y}
              r="11"
              tabIndex={0}
              className="cursor-pointer fill-transparent focus-visible:stroke-brand-orange"
              strokeWidth="2"
              onMouseEnter={() => setSelected(index)}
              onMouseLeave={() => setSelected(null)}
              onFocus={() => setSelected(index)}
              onClick={() => setSelected(index)}
              onKeyDown={(event) => onKeyDown(event, index)}
            />
            <circle
              cx={point.x}
              cy={point.y}
              r="3.5"
              aria-hidden="true"
              className={cn(
                'fill-brand-navy stroke-white',
                selected === index && 'fill-brand-orange',
              )}
              strokeWidth="2"
            />
          </g>
        ))}
      </svg>

      <figcaption className="mt-2 flex flex-wrap items-center gap-4 text-xs text-stock-order">
        <span className="flex items-center gap-1.5">
          <span aria-hidden="true" className="h-0.5 w-5 bg-brand-navy" />
          Période
        </span>
        {previous.length > 0 && (
          <span className="flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="h-0 w-5 border-t-2 border-dashed border-line"
            />
            Période précédente
          </span>
        )}
      </figcaption>

      <div className="mt-1">
        <button
          type="button"
          aria-expanded={showTable}
          onClick={() => setShowTable((value) => !value)}
          className="inline-flex min-h-11 items-center text-sm font-semibold text-brand-teal underline hover:opacity-80 focus-visible:ring-2 focus-visible:ring-brand-teal"
        >
          Voir les données
        </button>

        {showTable && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <caption className="sr-only">
                {label}, données de la période
              </caption>
              <thead>
                <tr className="border-b border-line text-stock-order">
                  <th scope="col" className="py-2 pr-3 font-semibold">
                    Date
                  </th>
                  <th scope="col" className="py-2 pr-3 font-semibold">
                    {label}
                  </th>
                  {previous.length > 0 && (
                    <th scope="col" className="py-2 font-semibold">
                      Période précédente
                    </th>
                  )}
                </tr>
              </thead>
              <tbody>
                {current.map((point, index) => (
                  <tr key={point.date} className="border-b border-line/60">
                    <th scope="row" className="py-1.5 pr-3 font-normal">
                      {formatDayShort(point.date)}
                    </th>
                    <td className="py-1.5 pr-3 tabular-nums">
                      {formatMillimes(point.millimes.toString())}
                    </td>
                    {previous.length > 0 && (
                      <td className="py-1.5 tabular-nums">
                        {before[index]
                          ? formatMillimes(before[index].millimes.toString())
                          : '—'}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </figure>
  );
}
