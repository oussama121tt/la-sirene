import { formatPrice } from '../../lib/money';
import { cn } from '@la-sirene/ui/cn';
import type { AdminOrderLine } from './types';

export interface OrderLinesProps {
  lines: AdminOrderLine[];
  className?: string;
}

/** Articles facturés d’une commande, avec les totaux par ligne. */
export function OrderLines({
  lines,
  className,
}: OrderLinesProps) {
  if (lines.length === 0) {
    return (
      <p className={cn('py-4 text-center text-stock-order', className)}>
        Aucun article.
      </p>
    );
  }

  return (
    <ul className={cn('divide-y divide-line', className)}>
      {lines.map((line) => (
        <li
          key={`${line.sku}-${line.variantLabel ?? ''}`}
          className="flex flex-wrap items-baseline justify-between gap-1 py-2"
        >
          <p className="min-w-0 font-semibold text-ink">
            {line.name}
            {line.variantLabel ? ` (${line.variantLabel})` : ''} × {line.quantity}
          </p>
          <p className="font-semibold tabular-nums text-brand-navy">
            {formatPrice(line.lineTotal)}
          </p>
        </li>
      ))}
    </ul>
  );
}
