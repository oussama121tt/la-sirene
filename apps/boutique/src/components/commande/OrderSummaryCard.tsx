import { cn } from '@la-sirene/ui/cn';
import Link from 'next/link';
import { formatDateFr } from '../../lib/commande/dates';
import { formatPrice } from '../../lib/price';
import { OrderStatusBadge } from './OrderStatusBadge';
import type { OrderSummary } from './types';

export interface OrderSummaryCardProps {
  order: OrderSummary;
  className?: string;
}

/** Carte d'une commande : un seul lien, le reste reste lisible. */
export function OrderSummaryCard({ order, className }: OrderSummaryCardProps) {
  const articles = `${order.itemCount} article${order.itemCount > 1 ? 's' : ''}`;

  return (
    <article
      className={cn(
        'group relative flex flex-col gap-2 rounded-ui border border-line bg-white p-4 outline-brand-teal hover:shadow-md has-[a:focus-visible]:outline-3 has-[a:focus-visible]:-outline-offset-3',
        className,
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h3 className="min-w-0 text-base font-semibold text-ink">
          <Link
            href={order.href}
            className="rounded-ui after:absolute after:inset-0 focus-visible:outline-none"
          >
            Commande n° {order.number}
          </Link>
        </h3>
        <OrderStatusBadge status={order.status} />
      </div>

      <p className="text-sm text-stock-order">
        {formatDateFr(order.createdAt)}
      </p>
      <p className="text-sm text-ink">{articles}</p>
      <p className="font-bold text-brand-navy">{formatPrice(order.total)}</p>
    </article>
  );
}
