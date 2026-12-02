'use client';

import { Button } from '@la-sirene/ui/button';
import { useState } from 'react';
import { AddressForm, type AddressFormValues } from '../../components/compte/AddressForm';
import { AddressList } from '../../components/compte/AddressList';
import { AccountMenu } from '../../components/compte/AccountMenu';
import { OtpInput } from '../../components/compte/OtpInput';
import { OtpStep } from '../../components/compte/OtpStep';
import { PhoneLoginForm } from '../../components/compte/PhoneLoginForm';
import { ProfileForm } from '../../components/compte/ProfileForm';
import { RestockAlertForm } from '../../components/compte/RestockAlertForm';
import { WishlistButton } from '../../components/compte/WishlistButton';
import { WishlistGrid } from '../../components/compte/WishlistGrid';
import type {
  CustomerProfile,
  SavedAddress,
  WishlistItem,
} from '../../components/compte/types';

const PROFILE: CustomerProfile = {
  fullName: 'Amira Ben Salah',
  phone: '22345678',
  email: 'amira@example.tn',
};

const INITIAL_ADDRESSES: SavedAddress[] = [
  {
    id: 'adresse-1',
    label: 'Maison',
    isDefault: true,
    fullName: 'Amira Ben Salah',
    phone: '22345678',
    governorate: 'Tunis',
    city: 'La Marsa',
    address: '12 rue des Pêcheurs, près de la pharmacie',
    note: 'Sonner deux fois.',
  },
  {
    id: 'adresse-2',
    label: 'Travail',
    isDefault: false,
    fullName: 'Amira Ben Salah',
    phone: '22345678',
    governorate: 'Ariana',
    city: 'Ariana Ville',
    address: 'Avenue de l’Indépendance, immeuble B',
  },
];

function wait(ms: number) {
  return new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Connexion : version réussie (avec délai) et version en erreur. */
export function PhoneLoginDemo({ failing = false }: { failing?: boolean }) {
  const [sent, setSent] = useState<string | null>(null);

  return (
    <div className="space-y-2">
      <PhoneLoginForm
        initialPhone={failing ? '22000000' : undefined}
        onSubmit={async (phone) => {
          await wait(failing ? 200 : 900);
          if (failing) {
            return {
              ok: false,
              message:
                'Ce numéro ne peut pas recevoir de code en démonstration.',
            };
          }
          setSent(phone);
          return { ok: true };
        }}
      />
      {sent && (
        <p role="status" className="text-sm font-medium text-stock-available">
          Code envoyé au +216 {sent.slice(0, 2)} {sent.slice(2, 5)}{' '}
          {sent.slice(5)} (démonstration).
        </p>
      )}
    </div>
  );
}

/** Saisie d’un code avec une erreur visible. */
export function OtpInputErrorDemo() {
  const [value, setValue] = useState('123');
  return (
    <OtpInput
      value={value}
      onChange={setValue}
      onComplete={() => undefined}
      error="Code incorrect ou expiré."
    />
  );
}

/** Étape SMS : compte à rebours de 10 s, code de démonstration 123456. */
export function OtpStepDemo() {
  const [step, setStep] = useState<'otp' | 'phone' | 'done'>('otp');

  if (step === 'done') {
    return (
      <div className="space-y-3 rounded-ui border border-line bg-white p-4">
        <p role="status" className="font-semibold text-stock-available">
          Connexion simulée : le code 123456 est accepté.
        </p>
        <Button variant="secondary" onClick={() => setStep('otp')}>
          Recommencer la démonstration
        </Button>
      </div>
    );
  }

  if (step === 'phone') {
    return (
      <div className="space-y-3">
        <PhoneLoginDemo />
        <Button variant="ghost" onClick={() => setStep('otp')}>
          Revenir au code
        </Button>
      </div>
    );
  }

  return (
    <OtpStep
      phone8="22345678"
      resendAfterSeconds={10}
      onVerify={async (code) => {
        await wait(400);
        if (code === '123456') {
          setStep('done');
          return { ok: true };
        }
        return {
          ok: false,
          message: 'Code incorrect. En démonstration, utilisez 123456.',
        };
      }}
      onResend={async () => {
        await wait(300);
      }}
      onChangePhone={() => setStep('phone')}
    />
  );
}

/** Menu du compte avec une déconnexion simulée. */
export function AccountMenuDemo() {
  const [message, setMessage] = useState<string | null>(null);

  return (
    <div className="space-y-2">
      <AccountMenu
        profile={PROFILE}
        activeHref="/compte/commandes"
        onLogout={() => setMessage('Déconnexion simulée.')}
      />
      {message && (
        <p role="status" className="text-sm text-stock-order">
          {message}
        </p>
      )}
    </div>
  );
}

/** Informations personnelles : e-mail en @erreur.tn pour voir le refus serveur. */
export function ProfileFormDemo() {
  return (
    <ProfileForm
      initial={PROFILE}
      onSubmit={async ({ email }) => {
        await wait(400);
        if (email?.endsWith('@erreur.tn')) {
          return {
            ok: false,
            errors: { email: 'Cet e-mail est déjà utilisé.' },
            message: 'Vérifiez vos informations.',
          };
        }
        return { ok: true };
      }}
    />
  );
}

/** Adresses : ajout, modification, suppression et état vide. */
export function AddressDemo() {
  const [addresses, setAddresses] = useState<SavedAddress[]>(INITIAL_ADDRESSES);
  const [editing, setEditing] = useState<SavedAddress | 'new' | null>(null);

  function save(values: AddressFormValues) {
    if (values.city.trim().toLowerCase() === 'erreur') {
      return Promise.resolve({
        ok: false as const,
        errors: { city: 'Cette ville n’est pas desservie.' },
        message: 'Vérifiez votre adresse.',
      });
    }

    setAddresses((current) => {
      const id = editing === 'new' || editing === null ? `adresse-${Date.now()}` : editing.id;
      const next: SavedAddress = {
        ...values,
        id,
        label: values.label,
        isDefault: values.isDefault || current.length === 0,
      };
      const others = current.map((address) =>
        next.isDefault ? { ...address, isDefault: false } : address,
      );
      return editing === 'new' || editing === null
        ? [...others, next]
        : others.map((address) => (address.id === id ? next : address));
    });
    setEditing(null);
    return Promise.resolve({ ok: true as const });
  }

  if (editing !== null) {
    return (
      <AddressForm
        initial={editing === 'new' ? {} : editing}
        onSubmit={save}
        onCancel={() => setEditing(null)}
        submitLabel={editing === 'new' ? 'Ajouter l’adresse' : 'Enregistrer'}
      />
    );
  }

  return (
    <div className="space-y-3">
      <AddressList
        addresses={addresses}
        onAdd={() => setEditing('new')}
        onEdit={(id) => {
          const found = addresses.find((address) => address.id === id);
          if (found) {
            setEditing(found);
          }
        }}
        onDelete={(id) =>
          setAddresses((current) => current.filter((address) => address.id !== id))
        }
        onSetDefault={(id) =>
          setAddresses((current) =>
            current.map((address) => ({
              ...address,
              isDefault: address.id === id,
            })),
          )
        }
      />
      {addresses.length > 0 && (
        <Button variant="ghost" onClick={() => setAddresses([])}>
          Vider la liste (état vide)
        </Button>
      )}
    </div>
  );
}

/** Liste d'envies : retrait réel et bouton de réinitialisation. */
export function WishlistDemo({ initial }: { initial: WishlistItem[] }) {
  const [items, setItems] = useState(initial);

  return (
    <div className="space-y-3">
      <WishlistGrid
        items={items}
        onRemove={(id) =>
          setItems((current) => current.filter((item) => item.id !== id))
        }
      />
      {items.length === 0 && (
        <Button variant="secondary" onClick={() => setItems(initial)}>
          Remplir à nouveau la liste
        </Button>
      )}
    </div>
  );
}

/** Cœur d'ajout : appel simulé de 500 ms pour voir l'état désactivé. */
export function WishlistButtonDemo() {
  const [active, setActive] = useState(false);

  return (
    <div className="flex items-center gap-3">
      <WishlistButton
        active={active}
        productName="Canne Horizon 4,20 m"
        onToggle={async () => {
          await wait(500);
          setActive((value) => !value);
        }}
      />
      <span className="text-sm text-stock-order">
        {active ? 'Dans la liste' : 'Pas encore dans la liste'}
      </span>
    </div>
  );
}

/** Alerte de réapprovisionnement : succès ou refus serveur. */
export function RestockDemo({ failing = false }: { failing?: boolean }) {
  return (
    <RestockAlertForm
      productName="Moulinet mer 6000"
      variantLabel="Taille 6000"
      defaultPhone={failing ? '22000000' : '22345678'}
      onSubmit={async () => {
        await wait(400);
        return failing
          ? {
              ok: false,
              message: 'Ce numéro est déjà inscrit pour ce produit.',
            }
          : { ok: true };
      }}
    />
  );
}
