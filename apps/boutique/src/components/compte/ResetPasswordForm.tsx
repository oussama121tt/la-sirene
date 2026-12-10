'use client';

import { PasswordInput } from '@la-sirene/ui/password-input';
import { cn } from '@la-sirene/ui/cn';
import { useId, useState, type FormEvent } from 'react';

export type ResetPasswordResult = { ok: true } | { ok: false; message: string };

export interface ResetPasswordFormProps {
  onSubmit: (password: string, confirmPassword: string) => Promise<ResetPasswordResult>;
  className?: string;
}

export function ResetPasswordForm({
  onSubmit,
  className,
}: ResetPasswordFormProps) {
  const uid = useId();
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending) {
      return;
    }
    setError(null);
    if (password.length < 8) {
      setError('Le mot de passe doit contenir au moins 8 caractères.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Les deux mots de passe ne correspondent pas.');
      return;
    }
    setSending(true);
    try {
      const result = await onSubmit(password, confirmPassword);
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
      className={cn('space-y-4', className)}
    >
      <PasswordInput
        id={`${uid}-password`}
        name="password"
        label="Nouveau mot de passe"
        autoComplete="new-password"
        maxLength={128}
        value={password}
        onChange={(event) => setPassword(event.target.value)}
        required
      />
      <PasswordInput
        id={`${uid}-confirm`}
        name="confirmPassword"
        label="Confirmer le mot de passe"
        autoComplete="new-password"
        maxLength={128}
        value={confirmPassword}
        onChange={(event) => setConfirmPassword(event.target.value)}
        required
      />
      <p aria-live="polite" className="min-h-0">
        {error && (
          <span className="text-sm font-medium text-brand-orange-dark">
            {error}
          </span>
        )}
      </p>
      <button
        type="submit"
        disabled={sending}
        className="inline-flex min-h-13 w-full items-center justify-center gap-2 rounded-ui bg-brand-navy px-4 py-2 text-base font-semibold text-white transition-[transform,opacity] active:scale-[0.98] disabled:pointer-events-none disabled:opacity-60"
      >
        {sending ? 'Enregistrement…' : 'Changer le mot de passe'}
      </button>
    </form>
  );
}
