export type Period = 'today' | '7d' | '30d' | 'month' | 'custom';

export interface Kpi {
  label: string;
  value: string;
  kind: 'money' | 'count' | 'percent';
  previous?: string | null;
  hint?: string;
}

/** Date ISO (jour) et valeur déjà formatée en chaîne. */
export interface SeriesPoint {
  date: string;
  value: string;
}

export interface RankedItem {
  label: string;
  sublabel?: string | null;
  value: string;
  quantity?: number;
  href?: string;
}
