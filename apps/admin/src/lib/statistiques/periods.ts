import type { Period } from '../../components/statistiques/types';

export const PERIOD_LABELS: Record<Period, string> = {
  today: 'Aujourd’hui',
  '7d': '7 jours',
  '30d': '30 jours',
  month: 'Ce mois',
  custom: 'Personnalisé',
};

export interface PeriodRange {
  /** Jours ISO « AAAA-MM-JJ », bornes comprises. */
  from: string;
  to: string;
  previousFrom: string;
  previousTo: string;
}

const TUNIS_DATE = new Intl.DateTimeFormat('fr-CA', {
  timeZone: 'Africa/Tunis',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

const DAY_LABEL = new Intl.DateTimeFormat('fr-FR', {
  timeZone: 'UTC',
  weekday: 'short',
  day: 'numeric',
  month: 'short',
});

/** Jour civil à Tunis (« 2026-12-02 ») pour un instant donné. */
export function tunisDay(reference: Date): string {
  const parts = TUNIS_DATE.formatToParts(reference);
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((item) => item.type === type)?.value ?? '';
  return `${part('year')}-${part('month')}-${part('day')}`;
}

function dayParts(day: string): [number, number, number] {
  const [year, month, date] = day.split('-').map(Number);
  return [year, month, date];
}

function dayNumber(day: string): number {
  const [year, month, date] = dayParts(day);
  return Math.floor(Date.UTC(year, month - 1, date) / 86_400_000);
}

function addDays(day: string, amount: number): string {
  const [year, month, date] = dayParts(day);
  return new Date(Date.UTC(year, month - 1, date + amount))
    .toISOString()
    .slice(0, 10);
}

/** « mar. 2 déc. » pour les infobulles. */
export function formatDayShort(day: string): string {
  const [year, month, date] = dayParts(day);
  return DAY_LABEL.format(new Date(Date.UTC(year, month - 1, date)));
}

/** Plage de la période et plage précédente de même durée. Null si personnalisée. */
export function periodRange(
  period: Period,
  reference: Date,
): PeriodRange | null {
  if (period === 'custom') {
    return null;
  }

  const to = tunisDay(reference);
  let from = to;
  if (period === '7d') {
    from = addDays(to, -6);
  } else if (period === '30d') {
    from = addDays(to, -29);
  } else if (period === 'month') {
    from = `${to.slice(0, 7)}-01`;
  }

  const length = dayNumber(to) - dayNumber(from) + 1;
  const previousTo = addDays(from, -1);
  const previousFrom = addDays(previousTo, -(length - 1));

  return { from, to, previousFrom, previousTo };
}
