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
import { SavedAddressPicker } from '../../../components/commande/SavedAddressPicker';
import type { DeliveryAddress } from '../../../components/commande/types';
import { fetchAddresses, fetchMe } from '../../../lib/compte/account-api';
import type { SavedAddress } from '../../../components/compte/types';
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

  // Client connecté : adresses enregistrées proposées en premier, nom,
  // téléphone et e-mail préremplis depuis le profil.
  const [addresses, setAddresses] = useState<SavedAddress[] | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [useOther, setUseOther] = useState(false);
  const [profile, setProfile] = useState<{
    fullName: string;
    phone: string | null;
    email: string;
  } | null>(null);

  useEffect(() => {
    const existing = loadCheckoutDraft();
    if (existing) {
      setDraft(existing);
      setEmail(existing.email ?? '');
    }
  }, []);

  useEffect(() => {
    fetchMe().then((me) => {
      if (!me.ok) return;
      setProfile(me.data);
      setEmail((current) => current || me.data.email);
      fetchAddresses().then((result) => {
        if (!result.ok) return;
        setAddresses(result.data);
        const preferred =
          result.data.find((a) => a.isDefault) ?? result.data[0] ?? null;
        setSelectedId(preferred?.id ?? null);
      });
    });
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

  function proceed(delivery: DeliveryAddress) {
    saveCheckoutDraft({
      clientRequestId: ensureClientRequestId(),
      delivery,
      email: email.trim() || undefined,
    });
    router.push('/commande/recapitulatif');
  }

  async function handleSubmit(values: DeliveryAddress): Promise<DeliveryResult> {
    proceed(values);
    return { ok: true };
  }

  function handleUseSelected() {
    const selected = addresses?.find((a) => a.id === selectedId);
    if (!selected) return;
    const { id: _id, label: _label, isDefault: _isDefault, ...delivery } = selected;
    proceed(delivery);
  }

  const showPicker =
    (addresses?.length ?? 0) > 0 && !useOther && !draft?.delivery?.address;

  // Préremplissage du formulaire libre : profil du client connecté d'abord,
  // sinon le brouillon déjà saisi.
  const prefill = draft?.delivery ?? {
    fullName: profile?.fullName ?? '',
    phone: profile?.phone ?? '',
  };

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

      {showPicker ? (
        <div className="space-y-4">
          <SavedAddressPicker
            addresses={addresses!}
            selectedId={selectedId}
            onSelect={setSelectedId}
            onUseOther={() => setUseOther(true)}
          />
          <button
            type="button"
            disabled={!selectedId}
            onClick={handleUseSelected}
            className="inline-flex min-h-12 w-full items-center justify-center rounded-ui bg-brand-navy px-4 font-semibold text-white disabled:pointer-events-none disabled:opacity-60"
          >
            Continuer
          </button>
        </div>
      ) : (
        <DeliveryForm
          key={draft ? 'rempli' : profile ? 'profil' : 'vide'}
          initialValues={prefill}
          onSubmit={handleSubmit}
          submitLabel="Continuer"
        />
      )}
    </div>
  );
}
