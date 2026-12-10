'use client';

import { PasswordInput } from '@la-sirene/ui/password-input';
import { cn } from '@la-sirene/ui/cn';
import { useId, useState, type FormEvent } from 'react';

export type DeleteAccountResult = { ok: true } | { ok: false; message: string };

export interface DeleteAccountFormProps {
  onSubmit: (password: string) => Promise<DeleteAccountResult>;
  className?: string;
}

/** Suppression du compte : mot de passe requis, confirmation explicite. */
export function DeleteAccountForm({ onSubmit, className }: DeleteAccountFormProps) {
  const uid = useId();
  const [confirming, setConfirming] = useState(false);
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending) {
      return;
    }
    setError(null);
    setSending(true);
    try {
      const result = await onSubmit(password);
      if (!result.ok) {
        setError(result.message);
      }
    } finally {
      setSending(false);
    }
  }

  if (!confirming) {
    return (
      <button
        type="button"
        onClick={() => setConfirming(true)}
        className={cn(
          'inline-flex min-h-11 items-center font-semibold text-brand-orange-dark underline focus-visible:ring-2 focus-visible:ring-brand-teal',
          className,
        )}
      >
        Supprimer mon compte
      </button>
    );
  }

  return (
    <form
      noValidate
      onSubmit={handleSubmit}
      className={cn('space-y-4 rounded-ui border border-line bg-white p-4', className)}
    >
      <p className="text-sm text-ink">
        Votre compte sera supprimé. Les commandes déjà passées restent
        conservées, mais sans vos coordonnées (anonymisées).
      </p>
      <PasswordInput
        id={`${uid}-password`}
        name="password"
        label="Confirmez avec votre mot de passe"
        autoComplete="current-password"
        maxLength={128}
        value={password}
        onChange={(event) => setPassword(event.target.value)}
        required
      />
      <p aria-live="polite" className="min-h-0">
        {error && (
          <span className="text-sm font-medium text-brand-orange-dark">
            {error}
          </span>
        )}
      </p>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setConfirming(false)}
          className="inline-flex min-h-12 flex-1 items-center justify-center rounded-ui border border-line px-4 text-base font-semibold text-ink"
        >
          Annuler
        </button>
        <button
          type="submit"
          disabled={sending}
          className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-ui bg-brand-orange-dark px-4 text-base font-semibold text-white disabled:pointer-events-none disabled:opacity-60"
        >
          {sending ? 'Suppression…' : 'Confirmer la suppression'}
        </button>
      </div>
    </form>
  );
}
