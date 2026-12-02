import { Badge } from '@la-sirene/ui/badge';
import { cn } from '@la-sirene/ui/cn';
import Link from 'next/link';

export interface LowStockItem {
  id: string;
  name: string;
  variantLabel?: string | null;
  stock: number;
  /** Lien direct vers l'ajustement de la variante. */
  href: string;
}

export interface LowStockWidgetProps {
  items: LowStockItem[];
  allHref?: string;
  className?: string;
}

/** Cinq variantes au plus dont le stock demande une décision. */
export function LowStockWidget({
  items,
  allHref = '/stock',
  className,
}: LowStockWidgetProps) {
  const shown = items.slice(0, 5);

  return (
    <div className={cn('min-w-0', className)}>
      {shown.length === 0 ? (
        <p className="py-4 text-center text-stock-order">
          Aucun stock bas pour le moment
        </p>
      ) : (
        <ul className="divide-y divide-line">
          {shown.map((item) => (
            <li
              key={item.id}
              className="flex min-w-0 items-center gap-3 py-2"
            >
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-ink">{item.name}</p>
                {item.variantLabel && (
                  <p className="text-xs text-stock-order">{item.variantLabel}</p>
                )}
                <Badge
                  tone={item.stock > 0 ? 'incoming' : 'onOrder'}
                  className="mt-1 text-xs"
                >
                  {item.stock > 0 ? 'Stock bas' : 'Rupture'}
                </Badge>
              </div>
              <p className="shrink-0 font-display text-2xl font-semibold tabular-nums text-brand-navy">
                {item.stock}
              </p>
              <Link
                href={item.href}
                className="inline-flex min-h-11 shrink-0 items-center rounded-ui px-2 text-sm font-semibold text-brand-teal underline focus-visible:ring-2 focus-visible:ring-brand-teal"
              >
                Ajuster
              </Link>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-2 border-t border-line pt-2">
        <Link
          href={allHref}
          className="inline-flex min-h-11 items-center text-sm font-semibold text-brand-teal underline focus-visible:ring-2 focus-visible:ring-brand-teal"
        >
          Voir tout le stock
        </Link>
      </div>
    </div>
  );
}
