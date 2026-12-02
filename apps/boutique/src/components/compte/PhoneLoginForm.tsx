'use client';

import { Input } from '@la-sirene/ui/input';
import { cn } from '@la-sirene/ui/cn';
import { useId, useState, type FormEvent } from 'react';
import { normalizeTunisianPhone } from '../../lib/commande/phone';

export type PhoneLoginResult =
  | { ok: true }
  | { ok: false; message: string };

export interface PhoneLoginFormProps {
  onSubmit: (phone8: string) => Promise<PhoneLoginResult>;
  initialPhone?: string;
  className?: string;
}

/** Première étape de la connexion : le numéro qui recevra le code. */
export function PhoneLoginForm({
  onSubmit,
  initialPhone = '',
  className,
}: PhoneLoginFormProps) {
  const inputId = useId();
  const errorId = useId();
  const [phone, setPhone] = useState(initialPhone);
  const [error, setError] = useState<string | null>(null);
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
      if (!result.ok) {
        setError(result.message);
      }
    } finally {
      setSending(false);
    }
  }

  return (
    <form
      noValidate
      onSubmit={handleSubmit}
      className={cn(
        'space-y-4 rounded-ui border border-line bg-white p-4',
        className,
      )}
    >
      <div className="space-y-1">
        <h2 className="font-display text-title font-semibold text-brand-navy">
          Connexion
        </h2>
        <p className="text-sm text-stock-order">
          Recevez un code par SMS. Pas de mot de passe à retenir.
        </p>
      </div>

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
        className="inline-flex min-h-13 w-full items-center justify-center gap-2 rounded-ui bg-brand-navy px-4 py-2 text-base font-semibold text-white transition-[transform,opacity] active:scale-[0.98] disabled:pointer-events-none disabled:opacity-60"
      >
        {sending && (
          <span
            aria-hidden="true"
            className="size-4 animate-spin rounded-full border-2 border-current border-r-transparent"
          />
        )}
        {sending ? 'Envoi…' : 'Recevoir le code'}
      </button>
    </form>
  );
}
