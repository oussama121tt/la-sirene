import { cn } from '@la-sirene/ui/cn';
import { formatPrice } from '../../lib/money';
import type { RankedItem } from './types';

export interface TopProductsTableProps {
  items: RankedItem[];
  emptyLabel?: string;
  className?: string;
}

/** Meilleures ventes : cartes sur téléphone, tableau dès 1024 px. */
export function TopProductsTable({
  items,
  emptyLabel = 'Aucune vente sur cette période',
  className,
}: TopProductsTableProps) {
  if (items.length === 0) {
    return (
      <p className={cn('py-4 text-center text-stock-order', className)}>
        {emptyLabel}
      </p>
    );
  }

  return (
    <div className={cn('min-w-0', className)}>
      <ul className="space-y-2 lg:hidden">
        {items.map((item, index) => (
          <li
            key={`${item.label}-${index}`}
            className="flex items-center gap-3 rounded-ui border border-line p-3"
          >
            <span
              aria-hidden="true"
              className="flex size-8 shrink-0 items-center justify-center rounded-full bg-surface font-display font-semibold tabular-nums text-brand-navy"
            >
              {index + 1}
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-ink">{item.label}</p>
              {item.sublabel && (
                <p className="text-xs text-stock-order">{item.sublabel}</p>
              )}
              <p className="text-sm text-stock-order">
                {item.quantity ?? 0} vendu{(item.quantity ?? 0) > 1 ? 's' : ''}
              </p>
            </div>
            <p className="shrink-0 font-semibold tabular-nums text-brand-navy">
              {formatPrice(item.value)}
            </p>
          </li>
        ))}
      </ul>

      <div className="hidden overflow-x-auto lg:block">
        <table className="w-full text-left text-sm">
          <caption className="sr-only">Meilleures ventes</caption>
          <thead>
            <tr className="border-b border-line text-stock-order">
              <th scope="col" className="py-2 pr-3 font-semibold">
                Rang
              </th>
              <th scope="col" className="py-2 pr-3 font-semibold">
                Produit
              </th>
              <th scope="col" className="py-2 pr-3 text-right font-semibold">
                Quantité
              </th>
              <th scope="col" className="py-2 text-right font-semibold">
                Chiffre d’affaires
              </th>
            </tr>
          </thead>
          <tbody>
            {items.map((item, index) => (
              <tr key={`${item.label}-${index}`} className="border-b border-line/60">
                <td className="py-2 pr-3 tabular-nums text-stock-order">
                  {index + 1}
                </td>
                <th scope="row" className="py-2 pr-3 font-normal">
                  <span className="block font-semibold text-ink">
                    {item.label}
                  </span>
                  {item.sublabel && (
                    <span className="block text-xs text-stock-order">
                      {item.sublabel}
                    </span>
                  )}
                </th>
                <td className="py-2 pr-3 text-right tabular-nums">
                  {item.quantity ?? 0}
                </td>
                <td className="py-2 text-right font-semibold tabular-nums text-brand-navy">
                  {formatPrice(item.value)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
