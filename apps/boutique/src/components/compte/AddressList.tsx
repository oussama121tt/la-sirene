'use client';

import { cn } from '@la-sirene/ui/cn';
import { AddressCard } from './AddressCard';
import type { SavedAddress } from './types';

export interface AddressListProps {
  addresses: SavedAddress[];
  onAdd: () => void;
  onEdit: (id: string) => void;
  onDelete: (id: string) => void;
  onSetDefault: (id: string) => void;
  className?: string;
}

const MAX_ADDRESSES = 5;

/** Liste des adresses enregistrées, plafonnée à cinq. */
export function AddressList({
  addresses,
  onAdd,
  onEdit,
  onDelete,
  onSetDefault,
  className,
}: AddressListProps) {
  return (
    <div className={cn('space-y-3', className)}>
      {addresses.length === 0 ? (
        <div className="rounded-ui border border-line bg-white p-4 text-stock-order">
          <p>Aucune adresse enregistrée</p>
        </div>
      ) : (
        <ul className="space-y-3">
          {addresses.map((address) => (
            <li key={address.id}>
              <AddressCard
                address={address}
                onEdit={() => onEdit(address.id)}
                onDelete={() => onDelete(address.id)}
                onSetDefault={() => onSetDefault(address.id)}
              />
            </li>
          ))}
        </ul>
      )}

      {addresses.length >= MAX_ADDRESSES ? (
        <p className="text-sm text-stock-order">5 adresses au maximum</p>
      ) : (
        <button
          type="button"
          onClick={onAdd}
          className="inline-flex min-h-12 w-full items-center justify-center rounded-ui border border-brand-navy px-4 font-semibold text-brand-navy hover:opacity-80 focus-visible:ring-2 focus-visible:ring-brand-teal"
        >
          Ajouter une adresse
        </button>
      )}
    </div>
  );
}
