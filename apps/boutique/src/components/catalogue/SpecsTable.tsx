import { cn } from '@la-sirene/ui/cn';

export interface SpecsRow {
  label: string;
  value: string;
}

export interface SpecsTableProps {
  rows: SpecsRow[];
  className?: string;
}

/** Caractéristiques en deux colonnes ; une seule colonne sur très petit écran. */
export function SpecsTable({ rows, className }: SpecsTableProps) {
  if (rows.length === 0) {
    return null;
  }

  return (
    <dl
      className={cn(
        'overflow-hidden rounded-ui border border-line bg-white',
        className,
      )}
    >
      {rows.map((row, index) => (
        <div
          key={`${row.label}-${index}`}
          className={cn(
            'grid gap-1 border-b border-line px-3 py-3 last:border-b-0 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] sm:gap-4',
            index % 2 === 1 && 'bg-surface',
          )}
        >
          <dt className="font-semibold text-brand-navy">{row.label}</dt>
          <dd className="text-ink">{row.value}</dd>
        </div>
      ))}
    </dl>
  );
}
