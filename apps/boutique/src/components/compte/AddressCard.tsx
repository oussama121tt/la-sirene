'use client';

import { Badge } from '@la-sirene/ui/badge';
import { cn } from '@la-sirene/ui/cn';
import { useState } from 'react';
import { formatTunisianPhone } from '../../lib/commande/phone';
import type { SavedAddress } from './types';

export interface AddressCardProps {
  address: SavedAddress;
  onEdit: () => void;
  onDelete: () => void;
  onSetDefault: () => void;
  className?: string;
}

/** Une adresse enregistrée, avec suppression en deux temps. */
export function AddressCard({
  address,
  onEdit,
  onDelete,
  onSetDefault,
  className,
}: AddressCardProps) {
  const [confirming, setConfirming] = useState(false);
  const label = address.label?.trim() || 'Adresse';

  return (
    <article
      className={cn(
        'rounded-ui border border-line bg-white p-4',
        address.isDefault && 'border-brand-teal',
        className,
      )}
    >
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="text-base font-semibold text-brand-navy">{label}</h3>
        {address.isDefault && <Badge tone="available">Par défaut</Badge>}
      </div>

      <address className="mt-2 space-y-1 text-sm not-italic text-ink">
        <p className="font-semibold">{address.fullName}</p>
        <p>{formatTunisianPhone(address.phone)}</p>
        <p>{address.address}</p>
        <p>
          {address.city}, {address.governorate}
        </p>
        {address.note && (
          <p className="text-stock-order">Note : {address.note}</p>
        )}
      </address>

      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={onEdit}
          className="inline-flex min-h-11 items-center rounded-ui border border-brand-navy px-3 text-sm font-semibold text-brand-navy hover:opacity-80 focus-visible:ring-2 focus-visible:ring-brand-teal"
        >
          Modifier
        </button>
        <button
          type="button"
          onClick={() => {
            if (confirming) {
              onDelete();
            } else {
              setConfirming(true);
            }
          }}
          className="inline-flex min-h-11 items-center rounded-ui px-3 text-sm font-semibold text-brand-orange-dark hover:opacity-70 focus-visible:ring-2 focus-visible:ring-brand-orange-dark"
        >
          {confirming ? 'Confirmer la suppression' : 'Supprimer'}
        </button>
        {!address.isDefault && (
          <button
            type="button"
            onClick={onSetDefault}
            className="inline-flex min-h-11 items-center rounded-ui px-3 text-sm font-semibold text-brand-teal hover:opacity-80 focus-visible:ring-2 focus-visible:ring-brand-teal"
          >
            Définir par défaut
          </button>
        )}
      </div>
    </article>
  );
}
