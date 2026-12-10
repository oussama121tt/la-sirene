'use client';

import { useEffect, useState } from 'react';
import { ApiError } from '../../lib/api';
import { errorMessage } from '../../lib/error-message';
import { ordersApi } from '../../lib/commandes/api';
import { Alert } from '../alert';
import { CustomerBlock } from './CustomerBlock';
import { DeliverySlip } from './DeliverySlip';
import { InternalNotes } from './InternalNotes';
import { OrderDetailHeader } from './OrderDetailHeader';
import { OrderLines } from './OrderLines';
import { OrderTimeline } from './OrderTimeline';
import { OrderTotals } from './OrderTotals';
import { StatusChangeDialog, type StatusChangePayload } from './StatusChangeDialog';
import type { AdminOrderDetail, AdminOrderStatus } from './types';

export function OrderDetailScreen({ id }: { id: string }) {
  const [order, setOrder] = useState<AdminOrderDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pendingTo, setPendingTo] = useState<AdminOrderStatus | null>(null);
  const [showSlip, setShowSlip] = useState(false);

  useEffect(() => {
    ordersApi.detail(id).then(setOrder, (cause: unknown) => setError(errorMessage(cause)));
  }, [id]);

  async function confirmChange(payload: StatusChangePayload) {
    if (!pendingTo) {
      return;
    }
    try {
      const updated = await ordersApi.changeStatus(id, pendingTo, payload);
      setOrder(updated);
      setError(null);
      setPendingTo(null);
    } catch (cause) {
      setError(
        cause instanceof ApiError && cause.kind === 'invalid'
          ? cause.message
          : errorMessage(cause),
      );
      setPendingTo(null);
    }
  }

  async function addNote(text: string) {
    try {
      const updated = await ordersApi.addNote(id, text);
      setOrder(updated);
      return { ok: true as const };
    } catch (cause) {
      return {
        ok: false as const,
        message:
          cause instanceof ApiError && cause.kind === 'invalid'
            ? cause.message
            : errorMessage(cause),
      };
    }
  }

  if (error && !order) {
    return <Alert>{error}</Alert>;
  }
  if (!order) {
    return <p className="py-6 text-center text-stock-order">Chargement…</p>;
  }

  return (
    <div className="space-y-6">
      {error && <Alert>{error}</Alert>}

      <OrderDetailHeader
        number={order.number}
        createdAt={order.createdAt}
        status={order.status}
        paymentStatus={order.paymentStatus}
        onAction={setPendingTo}
      />

      <CustomerBlock
        customerName={order.customerName}
        phone={order.phone}
        email={order.email}
        governorate={order.governorate}
        city={order.city}
        address={order.address}
        note={order.note}
        hasAccount={order.hasAccount}
      />

      <section className="space-y-2">
        <h2 className="font-display text-heading font-semibold text-brand-navy">
          Articles
        </h2>
        <OrderLines lines={order.lines} />
        <OrderTotals
          subtotal={order.subtotal}
          deliveryFee={order.deliveryFee}
          total={order.total}
          discount={order.discount}
        />
      </section>

      <section className="space-y-2">
        <h2 className="font-display text-heading font-semibold text-brand-navy">
          Historique
        </h2>
        <OrderTimeline events={order.events} />
      </section>

      <InternalNotes notes={order.internalNotes} onAdd={addNote} />

      <button
        type="button"
        onClick={() => setShowSlip((value) => !value)}
        className="inline-flex min-h-11 items-center rounded-ui border border-brand-navy px-4 font-semibold text-brand-navy hover:bg-surface"
      >
        {showSlip ? 'Masquer le bon de livraison' : 'Voir le bon de livraison'}
      </button>
      {showSlip && <DeliverySlip order={order} />}

      {pendingTo && (
        <StatusChangeDialog
          open
          orderNumber={order.number}
          to={pendingTo}
          onCancel={() => setPendingTo(null)}
          onConfirm={confirmChange}
        />
      )}
    </div>
  );
}
