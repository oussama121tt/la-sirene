'use client';

import { useHumanCheck } from '../../../components/human-check';
import { Button, buttonVariants } from '@la-sirene/ui/button';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useCart } from '../../../components/cart-provider';
import { OrderRecap } from '../../../components/commande/OrderRecap';
import { PaymentMethod } from '../../../components/commande/PaymentMethod';
import { priceCart, type PricedCart } from '../../../lib/commande/cart-api';
import { placeOrder } from '../../../lib/commande/order-api';
import {
  clearCheckoutDraft,
  loadCheckoutDraft,
  savePlacedOrderReceipt,
  type CheckoutDraft,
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
  const human = useHumanCheck();
  const router = useRouter();
  const { items, couponCode, clear } = useCart();
  // null jusqu'à l'effet qui suit l'hydratation (voir livraison-content.tsx) ;
  // undefined une fois lu s'il n'y a aucune adresse enregistrée.
  const [draft, setDraft] = useState<CheckoutDraft | null | undefined>(null);
  // Prix avec le vrai frais de livraison (le panier, lui, ne connaît pas
  // encore le gouvernorat) : recalculé ici dès que l'adresse est connue.
  const [priced, setPriced] = useState<PricedCart | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setDraft(loadCheckoutDraft() ?? undefined);
  }, []);

  useEffect(() => {
    if (!draft || items.length === 0) return;
    let cancelled = false;
    priceCart(items, couponCode ?? undefined, draft.delivery.governorate)
      .then((result) => {
        if (!cancelled) setPriced(result);
      })
      .catch(() => {
        if (!cancelled) setError('Le récapitulatif n’a pas pu être calculé.');
      });
    return () => {
      cancelled = true;
    };
  }, [draft, items, couponCode]);

  // Jamais de redirection automatique (voir livraison-content.tsx) : une
  // étape manquante affiche un message plutôt que de naviguer d'elle-même.
  if (draft === null) {
    return (
      <div
        aria-busy="true"
        className="h-40 animate-pulse rounded-ui border border-line bg-white"
      />
    );
  }
  if (!draft) {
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
    if (error) {
      return (
        <div className="space-y-3 rounded-ui border border-line bg-white p-4">
          <p role="alert" className="text-sm font-medium text-brand-orange-dark">
            {error}
          </p>
          <Link href="/panier" className={buttonVariants({})}>
            Retour au panier
          </Link>
        </div>
      );
    }
    return (
      <div
        aria-busy="true"
        className="h-40 animate-pulse rounded-ui border border-line bg-white"
      />
    );
  }

  async function handleConfirm() {
    if (submitting || !draft) return;
    setSubmitting(true);
    setError(null);
    const result = await placeOrder({
      clientRequestId: draft.clientRequestId,
      items,
      delivery: draft.delivery,
      email: draft.email,
      couponCode: couponCode ?? undefined,
      ...human.read(),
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
      phone: draft.delivery.phone,
      email: draft.email ?? null,
    });
    clearCheckoutDraft();
    clear();
    router.push(`/commande/confirmation/${encodeURIComponent(result.order.orderNumber)}`);
  }

  return (
    <div className="relative space-y-4">
      {human.field}
      <OrderRecap
        lines={priced.items}
        address={draft.delivery}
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
