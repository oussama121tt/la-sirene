import { cn } from '@la-sirene/ui/cn';
import { KpiCard } from './KpiCard';
import type { Kpi } from './types';

export interface KpiGridProps {
  kpis: Kpi[];
  loading?: boolean;
  className?: string;
}

/** Deux colonnes sur téléphone, quatre à partir de 1024 px. */
export function KpiGrid({ kpis, loading = false, className }: KpiGridProps) {
  return (
    <div className={cn('grid grid-cols-2 gap-3 lg:grid-cols-4', className)}>
      {kpis.map((kpi) => (
        <KpiCard key={kpi.label} kpi={kpi} loading={loading} />
      ))}
    </div>
  );
}
