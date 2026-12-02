import { cn } from '@la-sirene/ui/cn';
import type { ReactNode } from 'react';

export interface ChartCardProps {
  title: string;
  subtitle?: string;
  /** Zone d'action à droite du titre (« Voir les données »…). */
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}

/** Cadre commun des graphiques du tableau de bord. */
export function ChartCard({
  title,
  subtitle,
  action,
  children,
  className,
}: ChartCardProps) {
  return (
    <section
      className={cn(
        'min-w-0 rounded-ui border border-line bg-white p-4',
        className,
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="font-display text-heading font-semibold text-brand-navy">
            {title}
          </h2>
          {subtitle && (
            <p className="mt-1 text-sm text-stock-order">{subtitle}</p>
          )}
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
      <div className="mt-4 min-w-0">{children}</div>
    </section>
  );
}
