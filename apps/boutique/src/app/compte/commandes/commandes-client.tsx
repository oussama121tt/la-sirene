'use client';

import { useEffect, useState } from 'react';
import { OrderSummaryCard } from '../../../components/commande/OrderSummaryCard';
import { fetchOrders } from '../../../lib/compte/account-api';
import { useCustomer } from '../../../lib/compte/use-customer';
import type { OrderSummary } from '../../../components/commande/types';

export function CommandesClient() {
  const { profile, loading } = useCustomer();
  const [orders, setOrders] = useState<OrderSummary[] | null>(null);

  useEffect(() => {
    if (!profile) return;
    fetchOrders().then((result) => {
      if (result.ok) setOrders(result.data);
    });
  }, [profile]);

  if (loading || !profile || !orders) {
    return null;
  }

  if (orders.length === 0) {
    return (
      <p className="text-sm text-stock-order">
        Aucune commande pour l’instant.
      </p>
    );
  }

  return (
    <div className="space-y-3">
      {orders.map((order) => (
        <OrderSummaryCard key={order.number} order={order} />
      ))}
    </div>
  );
}
