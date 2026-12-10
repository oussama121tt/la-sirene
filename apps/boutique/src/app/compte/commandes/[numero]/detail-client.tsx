'use client';

import { useEffect, useState } from 'react';
import { formatDateFr } from '@la-sirene/format/dates';
import { OrderStatusBadge } from '../../../../components/commande/OrderStatusBadge';
import { OrderTimeline } from '../../../../components/commande/OrderTimeline';
import type { OrderStatus, OrderStatusEvent } from '../../../../components/commande/types';
import { formatPrice } from '../../../../lib/price';
import { fetchOrderDetail } from '../../../../lib/compte/account-api';
import { useCustomer } from '../../../../lib/compte/use-customer';

interface OrderLine {
  name: string;
  quantity: number;
  unitPrice: string;
}

interface OrderDetail {
  status: OrderStatus;
  createdAt: string;
  total: string;
  items: OrderLine[];
  statusEvents: { status: OrderStatus; createdAt: string; note?: string | null }[];
}

export function DetailClient({ numero }: { numero: string }) {
  const { profile, loading } = useCustomer();
  const [order, setOrder] = useState<OrderDetail | null | undefined>(null);

  useEffect(() => {
    if (!profile) return;
    fetchOrderDetail(numero).then((result) => {
      setOrder(result.ok ? (result.data as unknown as OrderDetail) : undefined);
    });
  }, [profile, numero]);

  if (loading || !profile || order === null) {
    return null;
  }

  if (!order) {
    return (
      <p className="text-sm text-stock-order">
        Commande introuvable.
      </p>
    );
  }

  const events: OrderStatusEvent[] = order.statusEvents.map((event) => ({
    status: event.status,
    at: event.createdAt,
    note: event.note,
  }));

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between rounded-ui border border-line bg-white p-4">
        <div>
          <p className="font-semibold text-ink">Commande n° {numero}</p>
          <p className="text-sm text-stock-order">{formatDateFr(order.createdAt)}</p>
        </div>
        <OrderStatusBadge status={order.status} />
      </div>

      <OrderTimeline events={events} current={order.status} />

      <div className="space-y-2 rounded-ui border border-line bg-white p-4">
        <h2 className="font-semibold text-ink">Articles</h2>
        <ul className="space-y-1">
          {order.items.map((item, index) => (
            <li key={index} className="flex justify-between text-sm text-ink">
              <span>
                {item.quantity} × {item.name}
              </span>
              <span>{formatPrice(item.unitPrice)}</span>
            </li>
          ))}
        </ul>
        <p className="flex justify-between border-t border-line pt-2 font-bold text-brand-navy">
          <span>Total</span>
          <span>{formatPrice(order.total)}</span>
        </p>
      </div>
    </div>
  );
}
