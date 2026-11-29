import { cn } from '@la-sirene/ui/cn';
import type { StockStatus } from './types';

export interface StockStatusLabelProps {
  status: StockStatus;
  size?: 'sm' | 'md';
  className?: string;
}

const STATUSES: Record<
  StockStatus,
  { label: string; dot: string; text: string }
> = {
  IN_STOCK: {
    label: 'En stock',
    dot: 'bg-stock-available',
    text: 'text-stock-available',
  },
  LOW_STOCK: {
    label: 'Stock limité',
    dot: 'bg-stock-incoming',
    text: 'text-stock-incoming',
  },
  OUT_OF_STOCK: {
    label: 'Rupture de stock',
    dot: 'bg-stock-order',
    text: 'text-stock-order',
  },
  INCOMING: {
    label: 'En arrivage',
    dot: 'bg-stock-incoming',
    text: 'text-stock-incoming',
  },
  ON_ORDER: {
    label: 'Sur commande',
    dot: 'bg-stock-order',
    text: 'text-stock-order',
  },
};

/** Pastille de disponibilité : couleur + texte, jamais la couleur seule. */
export function StockStatusLabel({
  status,
  size = 'md',
  className,
}: StockStatusLabelProps) {
  const { label, dot, text } = STATUSES[status];

  return (
    <p
      className={cn(
        'flex items-center gap-2',
        size === 'sm' ? 'text-sm' : 'text-base',
        text,
        className,
      )}
    >
      <span aria-hidden="true" className={cn('size-2 rounded-full', dot)} />
      {label}
    </p>
  );
}
