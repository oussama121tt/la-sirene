'use client';

import { buttonVariants } from '@la-sirene/ui/button';
import { Input } from '@la-sirene/ui/input';
import Link from 'next/link';
import { useEffect, useId, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useCart } from '../../../components/cart-provider';
import {
  DeliveryForm,
  type DeliveryResult,
} from '../../../components/commande/DeliveryForm';
import type { DeliveryAddress } from '../../../components/commande/types';
import {
  ensureClientRequestId,
  loadCheckoutDraft,
  saveCheckoutDraft,
  type CheckoutDraft,
} from '../../../lib/commande/checkout-storage';

export function LivraisonContent() {
  const router = useRouter();
  const { items, status } = useCart();
  // null jusqu'à l'effet qui suit l'hydratation : le serveur n'a pas accès
  // à sessionStorage, et lire pendant le rendu désynchroniserait le premier
  // rendu client de celui du serveur.
  const [draft, setDraft] = useState<CheckoutDraft | null>(null);
  const [email, setEmail] = useState('');
  const emailId = useId();

  useEffect(() => {
    const existing = loadCheckoutDraft();
    if (existing) {
      setDraft(existing);
      setEmail(existing.email ?? '');
    }
  }, []);

  // Jamais de redirection automatique : une page ouverte directement (lien
  // partagé, retour arrière) reste utilisable plutôt que de surprendre.
  if (items.length === 0 && status !== 'loading') {
    return (
      <div className="space-y-3 rounded-ui border border-line bg-white p-4">
        <p className="text-stock-order">Votre panier est vide.</p>
        <Link href="/panier" className={buttonVariants({})}>
          Retour au panier
        </Link>
      </div>
    );
  }

  async function handleSubmit(values: DeliveryAddress): Promise<DeliveryResult> {
    saveCheckoutDraft({
      clientRequestId: ensureClientRequestId(),
      delivery: values,
      email: email.trim() || undefined,
    });
    router.push('/commande/recapitulatif');
    return { ok: true };
  }

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <label htmlFor={emailId} className="block text-sm font-semibold text-ink">
          E-mail (facultatif)
        </label>
        <Input
          id={emailId}
          type="email"
          autoComplete="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="vous@exemple.com"
        />
        <p className="text-xs text-stock-order">
          Pour recevoir la confirmation et le suivi de votre commande par
          e-mail. Vous pouvez commander sans compte.
        </p>
      </div>

      <DeliveryForm
        key={draft ? 'rempli' : 'vide'}
        initialValues={draft?.delivery}
        onSubmit={handleSubmit}
        submitLabel="Continuer"
      />
    </div>
  );
}
