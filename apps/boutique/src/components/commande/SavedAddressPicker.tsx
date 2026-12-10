'use client';

import { Badge } from '@la-sirene/ui/badge';
import { cn } from '@la-sirene/ui/cn';
import { formatTunisianPhone } from '@la-sirene/format/phone';
import type { SavedAddress } from '../compte/types';

export interface SavedAddressPickerProps {
  addresses: SavedAddress[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onUseOther: () => void;
  className?: string;
}

/**
 * Choix rapide parmi les adresses enregistrées (client connecté), l'adresse
 * par défaut présélectionnée ; « Utiliser une autre adresse » révèle le
 * formulaire libre (DeliveryForm).
 */
export function SavedAddressPicker({
  addresses,
  selectedId,
  onSelect,
  onUseOther,
  className,
}: SavedAddressPickerProps) {
  return (
    <div
      role="radiogroup"
      aria-label="Adresse de livraison"
      className={cn('space-y-3', className)}
    >
      <ul className="space-y-3">
        {addresses.map((address) => {
          const checked = selectedId === address.id;
          const label = address.label?.trim() || 'Adresse';
          return (
            <li key={address.id}>
              <label
                className={cn(
                  'flex cursor-pointer gap-3 rounded-ui border border-line bg-white p-4 outline-brand-teal has-[:focus-visible]:outline-3 has-[:focus-visible]:-outline-offset-3',
                  checked && 'border-brand-teal ring-1 ring-brand-teal',
                )}
              >
                <input
                  type="radio"
                  name="adresse-enregistree"
                  checked={checked}
                  onChange={() => onSelect(address.id)}
                  className="mt-1 size-5 shrink-0 accent-brand-teal"
                />
                <div className="min-w-0 space-y-1 text-sm text-ink">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-semibold text-brand-navy">{label}</p>
                    {address.isDefault && (
                      <Badge tone="available">Par défaut</Badge>
                    )}
                  </div>
                  <p className="font-semibold">{address.fullName}</p>
                  <p>{formatTunisianPhone(address.phone)}</p>
                  <p>{address.address}</p>
                  <p>
                    {address.city}, {address.governorate}
                  </p>
                </div>
              </label>
            </li>
          );
        })}
      </ul>

      <button
        type="button"
        onClick={onUseOther}
        className="inline-flex min-h-11 items-center rounded-ui border border-brand-navy px-4 text-sm font-semibold text-brand-navy hover:bg-surface"
      >
        Utiliser une autre adresse
      </button>
    </div>
  );
}
