'use client';

import { Button } from '@la-sirene/ui/button';
import { cn } from '@la-sirene/ui/cn';
import { useId, useState } from 'react';
import {
  needsReason,
  ORDER_STATUS_LABELS,
} from '../../lib/commandes/transitions';
import { CONTROL } from '../field';
import type { AdminOrderStatus } from './types';

export interface StatusChangePayload {
  /** Code du motif, pour une annulation ou un retour. */
  reason?: string;
  /** Précision quand le motif est « Autre ». */
  note?: string;
  /** Remise en stock des articles. */
  restock?: boolean;
}

export interface StatusChangeDialogProps {
  open: boolean;
  orderNumber: string;
  to: AdminOrderStatus;
  onCancel: () => void;
  onConfirm: (payload: StatusChangePayload) => void | Promise<void>;
  className?: string;
}

const REASONS = [
  { value: 'unreachable', label: 'Client injoignable' },
  { value: 'customer_cancelled', label: 'Client a annulé' },
  { value: 'out_of_stock', label: 'Produit indisponible' },
  { value: 'wrong_address', label: 'Adresse erronée' },
  { value: 'other', label: 'Autre' },
];

/** Confirmation d'un changement d'état, avec motif et remise en stock. */
export function StatusChangeDialog({
  open,
  orderNumber,
  to,
  onCancel,
  onConfirm,
  className,
}: StatusChangeDialogProps) {
  const uid = useId();
  const reasonRequired = needsReason(to);
  const [reason, setReason] = useState('');
  const [note, setNote] = useState('');
  const [restock, setRestock] = useState(reasonRequired);
  const [error, setError] = useState<string | null>(null);

  if (!open) {
    return null;
  }

  function confirm() {
    if (reasonRequired) {
      if (reason === '') {
        setError('Choisissez un motif.');
        return;
      }
      if (reason === 'other' && note.trim() === '') {
        setError('Précisez le motif.');
        return;
      }
    }

    const payload: StatusChangePayload = {};
    if (reasonRequired) {
      payload.reason = reason;
      payload.restock = restock;
      if (reason === 'other') {
        payload.note = note.trim();
      }
    }
    setError(null);
    void onConfirm(payload);
  }

  return (
    <div className={cn('fixed inset-0 z-40', className)}>
      <button
        type="button"
        aria-label="Fermer la confirmation"
        onClick={onCancel}
        className="absolute inset-0 bg-ink/50"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${uid}-title`}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            onCancel();
          }
        }}
        className="absolute inset-x-0 bottom-0 max-h-[90dvh] space-y-4 overflow-y-auto rounded-t-ui bg-white p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:top-1/2 sm:right-auto sm:bottom-auto sm:left-1/2 sm:w-[28rem] sm:max-w-[calc(100%-2rem)] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-ui sm:pb-4"
      >
        <div className="space-y-1">
          <h2
            id={`${uid}-title`}
            className="font-display text-heading font-semibold text-brand-navy"
          >
            Confirmer le changement
          </h2>
          <p className="text-sm text-stock-order">
            Commande {orderNumber} : passer à « {ORDER_STATUS_LABELS[to]} » ?
          </p>
        </div>

        {reasonRequired && (
          <>
            <label className="block space-y-1 text-sm font-semibold text-ink">
              <span className="block">Motif</span>
              <select
                value={reason}
                onChange={(event) => {
                  setReason(event.target.value);
                  setError(null);
                }}
                className={cn(CONTROL, 'min-h-11')}
              >
                <option value="">Choisissez un motif</option>
                {REASONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>

            {reason === 'other' && (
              <label className="block space-y-1 text-sm font-semibold text-ink">
                <span className="block">Précisez le motif</span>
                <textarea
                  rows={2}
                  maxLength={200}
                  value={note}
                  onChange={(event) => setNote(event.target.value)}
                  className={cn(CONTROL, 'min-h-16 py-2')}
                />
              </label>
            )}

            <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm font-semibold text-ink">
              <input
                type="checkbox"
                checked={restock}
                onChange={(event) => setRestock(event.target.checked)}
                className="size-5 rounded-ui border border-ink/60 accent-brand-teal"
              />
              Remettre les articles en stock
            </label>
          </>
        )}

        {error && (
          <p role="alert" className="text-sm font-medium text-brand-orange-dark">
            {error}
          </p>
        )}

        <div className="flex flex-col gap-2 sm:flex-row">
          <Button fullWidth onClick={confirm}>
            Confirmer
          </Button>
          <Button variant="secondary" fullWidth onClick={onCancel}>
            Annuler
          </Button>
        </div>
      </div>
    </div>
  );
}
