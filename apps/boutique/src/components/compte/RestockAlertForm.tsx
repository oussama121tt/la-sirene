'use client';

import { Input } from '@la-sirene/ui/input';
import { cn } from '@la-sirene/ui/cn';
import { useId, useState, type FormEvent } from 'react';
import { maskPhone } from '../../lib/compte/mask';
import { normalizeTunisianPhone } from '../../lib/commande/phone';

export type RestockAlertResult =
  | { ok: true }
  | { ok: false; message: string };

export interface RestockAlertFormProps {
  productName: string;
  variantLabel?: string;
  defaultPhone?: string;
  onSubmit: (phone8: string) => Promise<RestockAlertResult>;
  className?: string;
}

/** Alerte SMS quand une variante en rupture revient en stock. */
export function RestockAlertForm({
  productName,
  variantLabel,
  defaultPhone = '',
  onSubmit,
  className,
}: RestockAlertFormProps) {
  const inputId = useId();
  const errorId = useId();
  const [phone, setPhone] = useState(defaultPhone);
  const [error, setError] = useState<string | null>(null);
  const [phone8, setPhone8] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending) {
      return;
    }
    setError(null);

    const normalized = normalizeTunisianPhone(phone);
    if (normalized === null) {
      setError('Numéro invalide : 8 chiffres, par exemple 22 345 678.');
      return;
    }

    setSending(true);
    try {
      const result = await onSubmit(normalized);
      if (result.ok) {
        setPhone8(normalized);
      } else {
        setError(result.message);
      }
    } finally {
      setSending(false);
    }
  }

  return (
    <section
      className={cn(
        'space-y-3 rounded-ui border border-line bg-white p-4',
        className,
      )}
    >
      <div className="space-y-1">
        <h2 className="font-display text-heading font-semibold text-brand-navy">
          Ce produit est en rupture
        </h2>
        <p className="text-sm text-ink">
          Prévenez-moi par SMS quand il revient.
        </p>
        <p className="text-sm font-semibold text-ink">
          {productName}
          {variantLabel && (
            <span className="block text-xs font-normal text-stock-order">
              {variantLabel}
            </span>
          )}
        </p>
      </div>

      {phone8 ? (
        <p role="status" className="text-sm font-medium text-stock-available">
          C’est noté : vous recevrez un SMS au {maskPhone(phone8)}.
        </p>
      ) : (
        <form noValidate onSubmit={handleSubmit} className="space-y-3">
          <div className="space-y-1">
            <label
              htmlFor={inputId}
              className="block text-sm font-semibold text-ink"
            >
              Téléphone
            </label>
            <div className="flex items-stretch">
              <span
                aria-hidden="true"
                className="inline-flex min-h-11 items-center rounded-l-ui border border-r-0 border-ink/60 bg-surface px-3 text-base text-stock-order"
              >
                +216
              </span>
              <Input
                id={inputId}
                name="phone"
                type="tel"
                inputMode="tel"
                autoComplete="tel-national"
                value={phone}
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? errorId : undefined}
                onChange={(event) => setPhone(event.target.value)}
                className="min-w-0 flex-1 rounded-l-none"
              />
            </div>
            <p id={errorId} aria-live="polite" className="min-h-0">
              {error && (
                <span className="text-sm font-medium text-brand-orange-dark">
                  {error}
                </span>
              )}
            </p>
          </div>

          <button
            type="submit"
            disabled={sending}
            className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-ui bg-brand-navy px-4 py-2 text-base font-semibold text-white transition-[transform,opacity] active:scale-[0.98] disabled:pointer-events-none disabled:opacity-60"
          >
            {sending && (
              <span
                aria-hidden="true"
                className="size-4 animate-spin rounded-full border-2 border-current border-r-transparent"
              />
            )}
            {sending ? 'Envoi…' : 'Me prévenir'}
          </button>
        </form>
      )}

      <p className="text-xs text-stock-order">
        Un seul SMS, uniquement pour ce produit.
      </p>
    </section>
  );
}
