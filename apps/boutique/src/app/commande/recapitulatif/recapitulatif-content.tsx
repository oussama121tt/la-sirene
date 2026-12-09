'use client';

import { Button, buttonVariants } from '@la-sirene/ui/button';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { useCart } from '../../../components/cart-provider';
import { OrderRecap } from '../../../components/commande/OrderRecap';
import { PaymentMethod } from '../../../components/commande/PaymentMethod';
import { placeOrder } from '../../../lib/commande/order-api';
import {
  clearCheckoutDraft,
  loadCheckoutDraft,
  savePlacedOrderReceipt,
} from '../../../lib/commande/checkout-storage';

function GoTo({ href, label }: { href: string; label: string }) {
  return (
    <div className="space-y-3 rounded-ui border border-line bg-white p-4">
      <p className="text-stock-order">{label}</p>
      <Link href={href} className={buttonVariants({})}>
        Continuer
      </Link>
    </div>
  );
}

export function RecapitulatifContent() {
  const router = useRouter();
  const { items, priced, couponCode, clear } = useCart();
  const draft = useRef(loadCheckoutDraft());

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Jamais de redirection automatique (voir livraison-content.tsx) : une
  // étape manquante affiche un message plutôt que de naviguer d'elle-même.
  if (!draft.current) {
    return (
      <GoTo
        href="/commande/livraison"
        label="Indiquez d’abord votre adresse de livraison."
      />
    );
  }
  if (items.length === 0) {
    return <GoTo href="/panier" label="Votre panier est vide." />;
  }
  if (!priced) {
    return (
      <div
        aria-busy="true"
        className="h-40 animate-pulse rounded-ui border border-line bg-white"
      />
    );
  }

  async function handleConfirm() {
    if (submitting || !draft.current) return;
    setSubmitting(true);
    setError(null);
    const result = await placeOrder({
      clientRequestId: draft.current.clientRequestId,
      items,
      delivery: draft.current.delivery,
      email: draft.current.email,
      couponCode: couponCode ?? undefined,
    });
    if (!result.ok) {
      setSubmitting(false);
      setError(result.message);
      if (result.code === 'PANIER_MODIFIE') {
        router.push('/panier');
      }
      return;
    }
    savePlacedOrderReceipt({
      orderNumber: result.order.orderNumber,
      phone: draft.current.delivery.phone,
      email: draft.current.email ?? null,
    });
    clearCheckoutDraft();
    clear();
    router.push('/commande/confirmation');
  }

  return (
    <div className="space-y-4">
      <OrderRecap
        lines={priced.items}
        address={draft.current.delivery}
        totals={priced.totals}
        editHref="/commande/livraison"
      />
      <PaymentMethod />
      {error && (
        <p role="alert" className="text-sm font-medium text-brand-orange-dark">
          {error}
        </p>
      )}
      <Button fullWidth disabled={submitting} onClick={handleConfirm}>
        {submitting ? 'Validation…' : 'Valider la commande'}
      </Button>
    </div>
  );
}
