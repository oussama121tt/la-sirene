import { cn } from '@la-sirene/ui/cn';
import Link from 'next/link';
import { formatPrice } from '../../lib/money';
import { formatDateFr } from '@la-sirene/format/dates';
import { AdminOrderStatusPill } from './AdminOrderStatusPill';
import { PaymentPill } from './PaymentPill';
import type { AdminOrderListItem } from './types';

export interface OrdersListProps {
  orders: AdminOrderListItem[];
  hrefFor?: (order: AdminOrderListItem) => string;
  emptyLabel?: string;
  className?: string;
}

const defaultHref = (order: AdminOrderListItem) =>
  `/commandes/${encodeURIComponent(order.id)}`;

/** Cartes sur téléphone, tableau à partir de 1024 px : une ligne, un lien. */
export function OrdersList({
  orders,
  hrefFor = defaultHref,
  emptyLabel = 'Aucune commande ne correspond à ces filtres',
  className,
}: OrdersListProps) {
  if (orders.length === 0) {
    return (
      <p className={cn('py-6 text-center text-stock-order', className)}>
        {emptyLabel}
      </p>
    );
  }

  return (
    <div className={cn('min-w-0', className)}>
      <ul className="space-y-3 lg:hidden">
        {orders.map((order) => (
          <li
            key={order.id}
            className="relative rounded-ui border border-line bg-white p-3"
          >
            <Link
              href={hrefFor(order)}
              aria-label={`Commande ${order.number}, ${order.customerName}, ${formatPrice(order.total)}`}
              className="absolute inset-0 rounded-ui focus-visible:outline-3 focus-visible:outline-brand-teal"
            />
            <div className="flex flex-wrap items-start justify-between gap-2">
              <p className="font-display font-semibold text-brand-navy">
                {order.number}
              </p>
              <p className="text-sm text-stock-order">
                {formatDateFr(order.createdAt)}
              </p>
            </div>
            <p className="mt-1 font-semibold text-ink">{order.customerName}</p>
            <p className="text-sm text-stock-order">
              {order.governorate} · {order.itemCount}{' '}
              {order.itemCount > 1 ? 'articles' : 'article'}
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <AdminOrderStatusPill status={order.status} />
              <PaymentPill status={order.paymentStatus} />
              <p className="ml-auto font-semibold tabular-nums text-brand-navy">
                {formatPrice(order.total)}
              </p>
            </div>
          </li>
        ))}
      </ul>

      <div className="hidden overflow-x-auto lg:block">
        <table className="w-full text-left text-sm">
          <caption className="sr-only">Liste des commandes</caption>
          <thead>
            <tr className="border-b border-line text-stock-order">
              <th scope="col" className="py-2 pr-3 font-semibold whitespace-nowrap">
                Numéro
              </th>
              <th scope="col" className="py-2 pr-3 font-semibold whitespace-nowrap">
                Date
              </th>
              <th scope="col" className="py-2 pr-3 font-semibold whitespace-nowrap">
                Client
              </th>
              <th scope="col" className="py-2 pr-3 font-semibold whitespace-nowrap">
                Gouvernorat
              </th>
              <th scope="col" className="py-2 pr-3 text-right font-semibold whitespace-nowrap">
                Articles
              </th>
              <th scope="col" className="py-2 pr-3 text-right font-semibold whitespace-nowrap">
                Total
              </th>
              <th scope="col" className="py-2 pr-3 font-semibold whitespace-nowrap">
                Statut
              </th>
              <th scope="col" className="py-2 font-semibold whitespace-nowrap">
                Paiement
              </th>
            </tr>
          </thead>
          <tbody>
            {orders.map((order) => (
              <tr
                key={order.id}
                className="relative border-b border-line/60 hover:bg-surface"
              >
                <td className="py-2 pr-3">
                  <Link
                    href={hrefFor(order)}
                    className="font-semibold text-brand-navy underline-offset-2 after:absolute after:inset-0 hover:underline"
                  >
                    {order.number}
                  </Link>
                </td>
                <td className="py-2 pr-3 text-stock-order">
                  {formatDateFr(order.createdAt)}
                </td>
                <td className="py-2 pr-3">{order.customerName}</td>
                <td className="py-2 pr-3 text-stock-order">
                  {order.governorate}
                </td>
                <td className="py-2 pr-3 text-right tabular-nums">
                  {order.itemCount}
                </td>
                <td className="py-2 pr-3 text-right font-semibold tabular-nums text-brand-navy">
                  {formatPrice(order.total)}
                </td>
                <td className="py-2 pr-3">
                  <AdminOrderStatusPill status={order.status} />
                </td>
                <td className="py-2">
                  <PaymentPill status={order.paymentStatus} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
