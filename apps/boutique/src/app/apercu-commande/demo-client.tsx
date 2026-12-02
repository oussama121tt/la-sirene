'use client';

import { Button } from '@la-sirene/ui/button';
import { useState } from 'react';
import { AddToCartButton } from '../../components/commande/AddToCartButton';
import { AddedToCartSheet } from '../../components/commande/AddedToCartSheet';
import { CartLineItem } from '../../components/commande/CartLineItem';
import { CouponField } from '../../components/commande/CouponField';
import { DeliveryForm } from '../../components/commande/DeliveryForm';
import type { CartLine } from '../../components/commande/types';
import { StarRatingInput } from '../../components/avis/StarRatingInput';

/** Les quatre états du bouton d'ajout, côte à côte. */
export function AddToCartStates() {
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      <AddToCartButton state="idle" onClick={() => undefined} />
      <AddToCartButton state="loading" onClick={() => undefined} />
      <AddToCartButton state="added" onClick={() => undefined} />
      <AddToCartButton state="disabled" onClick={() => undefined} />
    </div>
  );
}

/** Panier de démonstration : quantités et retraits réellement modifiables. */
export function CartLinesDemo({ lines }: { lines: CartLine[] }) {
  const [current, setCurrent] = useState(lines);
  const [busy, setBusy] = useState(false);

  return (
    <div className="space-y-3 rounded-ui border border-line bg-white px-4">
      {current.map((line) => (
        <CartLineItem
          key={line.id}
          line={line}
          busy={busy}
          onQuantityChange={(quantity) =>
            setCurrent((items) =>
              items.map((item) =>
                item.id === line.id ? { ...item, quantity } : item,
              ),
            )
          }
          onRemove={() =>
            setCurrent((items) =>
              items.filter((item) => item.id !== line.id),
            )
          }
        />
      ))}
      <div className="flex flex-wrap gap-2 pb-3">
        <Button
          variant="secondary"
          onClick={() => setBusy((value) => !value)}
        >
          {busy ? 'Fin du chargement simulé' : 'Simuler un chargement'}
        </Button>
        <Button variant="ghost" onClick={() => setCurrent(lines)}>
          Réinitialiser le panier
        </Button>
      </div>
    </div>
  );
}

/** Ouvre la feuille de confirmation d'ajout. */
export function AddedToCartDemo({ line }: { line: CartLine }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <AddToCartButton state="idle" onClick={() => setOpen(true)} />
      <AddedToCartSheet
        open={open}
        onClose={() => setOpen(false)}
        line={line}
        cartCount={3}
      />
    </>
  );
}

/** Code promo : « PROMO10 » réussit, tout autre code échoue. */
export function CouponDemo() {
  const [code, setCode] = useState<string | null>(null);

  return (
    <CouponField
      appliedCode={code}
      onApply={async (entered) => {
        if (entered === 'PROMO10') {
          setCode(entered);
          return { ok: true };
        }
        return {
          ok: false,
          message: 'Code inconnu. Essayez PROMO10 en démonstration.',
        };
      }}
      onRemove={() => setCode(null)}
    />
  );
}

/** Formulaire d'adresse : les erreurs serveur sont simulées au besoin. */
export function DeliveryFormDemo() {
  const [saved, setSaved] = useState<string | null>(null);

  return (
    <div className="space-y-3">
      <DeliveryForm
        initialValues={{ governorate: 'Tunis' }}
        onSubmit={async (values) => {
          if (values.city.toLowerCase() === 'erreur') {
            return {
              ok: false,
              errors: { city: 'Cette ville n’est pas desservie.' },
              message: 'Vérifiez votre adresse.',
            };
          }
          setSaved(values.fullName);
          return { ok: true };
        }}
      />
      {saved && (
        <p role="status" className="text-sm font-medium text-stock-available">
          Adresse enregistrée pour {saved} (démonstration).
        </p>
      )}
    </div>
  );
}

/** Choix de la note d'un avis. */
export function StarRatingInputDemo() {
  const [value, setValue] = useState<number | null>(4);

  return <StarRatingInput value={value} onChange={setValue} />;
}
