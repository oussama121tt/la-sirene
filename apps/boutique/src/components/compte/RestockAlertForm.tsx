'use client';

import { Input } from '@la-sirene/ui/input';
import { cn } from '@la-sirene/ui/cn';
import { useId, useState, type FormEvent } from 'react';
import { maskEmail } from '../../lib/compte/mask';

export type RestockAlertResult =
  | { ok: true }
  | { ok: false; message: string };

export interface RestockAlertFormProps {
  productName: string;
  variantLabel?: string;
  defaultEmail?: string;
  onSubmit: (email: string) => Promise<RestockAlertResult>;
  className?: string;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Alerte par e-mail quand une variante en rupture revient en stock. */
export function RestockAlertForm({
  productName,
  variantLabel,
  defaultEmail = '',
  onSubmit,
  className,
}: RestockAlertFormProps) {
  const inputId = useId();
  const errorId = useId();
  const [email, setEmail] = useState(defaultEmail);
  const [error, setError] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending) {
      return;
    }
    setError(null);

    const normalized = email.trim().toLowerCase();
    if (!EMAIL.test(normalized)) {
      setError('Adresse e-mail invalide.');
      return;
    }

    setSending(true);
    try {
      const result = await onSubmit(normalized);
      if (result.ok) {
        setConfirmed(normalized);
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
          Prévenez-moi par e-mail quand il revient.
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

      {confirmed ? (
        <p role="status" className="text-sm font-medium text-stock-available">
          C’est noté : vous recevrez un e-mail à {maskEmail(confirmed)}.
        </p>
      ) : (
        <form noValidate onSubmit={handleSubmit} className="space-y-3">
          <div className="space-y-1">
            <label
              htmlFor={inputId}
              className="block text-sm font-semibold text-ink"
            >
              E-mail
            </label>
            <Input
              id={inputId}
              name="email"
              type="email"
              inputMode="email"
              autoComplete="email"
              value={email}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? errorId : undefined}
              onChange={(event) => setEmail(event.target.value)}
            />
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
        Un seul e-mail, uniquement pour ce produit.
      </p>
    </section>
  );
}
