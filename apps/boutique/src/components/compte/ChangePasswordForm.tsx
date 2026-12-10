'use client';

import { PasswordInput } from '@la-sirene/ui/password-input';
import { cn } from '@la-sirene/ui/cn';
import { useId, useState, type FormEvent } from 'react';

export type ChangePasswordResult = { ok: true } | { ok: false; message: string };

export interface ChangePasswordFormProps {
  onSubmit: (
    currentPassword: string,
    newPassword: string,
    confirmPassword: string,
  ) => Promise<ChangePasswordResult>;
  className?: string;
}

/** Changement de mot de passe : exige le mot de passe actuel. */
export function ChangePasswordForm({
  onSubmit,
  className,
}: ChangePasswordFormProps) {
  const uid = useId();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [sending, setSending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending) {
      return;
    }
    setError(null);
    setSuccess(false);
    if (newPassword.length < 8) {
      setError('Le mot de passe doit contenir au moins 8 caractères.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Les deux mots de passe ne correspondent pas.');
      return;
    }
    setSending(true);
    try {
      const result = await onSubmit(currentPassword, newPassword, confirmPassword);
      if (result.ok) {
        setSuccess(true);
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
      } else {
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
      <h2 className="font-display text-title font-semibold text-brand-navy">
        Changer de mot de passe
      </h2>
      <PasswordInput
        id={`${uid}-current`}
        name="currentPassword"
        label="Mot de passe actuel"
        autoComplete="current-password"
        maxLength={128}
        value={currentPassword}
        onChange={(event) => setCurrentPassword(event.target.value)}
        required
      />
      <PasswordInput
        id={`${uid}-new`}
        name="newPassword"
        label="Nouveau mot de passe"
        autoComplete="new-password"
        maxLength={128}
        value={newPassword}
        onChange={(event) => setNewPassword(event.target.value)}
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
        {success && (
          <span className="text-sm font-medium text-stock-available">
            Mot de passe changé
          </span>
        )}
      </p>
      <button
        type="submit"
        disabled={sending}
        className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-ui bg-brand-navy px-4 py-2 text-base font-semibold text-white transition-[transform,opacity] active:scale-[0.98] disabled:pointer-events-none disabled:opacity-60"
      >
        {sending ? 'Enregistrement…' : 'Changer le mot de passe'}
      </button>
    </form>
  );
}
