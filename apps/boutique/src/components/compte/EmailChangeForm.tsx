'use client';

import { Input } from '@la-sirene/ui/input';
import { PasswordInput } from '@la-sirene/ui/password-input';
import { cn } from '@la-sirene/ui/cn';
import { useId, useState, type FormEvent } from 'react';
import { OtpInput } from './OtpInput';

export type StepResult = { ok: true } | { ok: false; message: string };

export interface EmailChangeFormProps {
  onRequest: (newEmail: string, currentPassword: string) => Promise<StepResult>;
  onConfirm: (code: string) => Promise<StepResult>;
  className?: string;
}

/** Changement d'e-mail : nouvelle adresse confirmée par un code. */
export function EmailChangeForm({
  onRequest,
  onConfirm,
  className,
}: EmailChangeFormProps) {
  const uid = useId();
  const [step, setStep] = useState<'demande' | 'code' | 'fait'>('demande');
  const [newEmail, setNewEmail] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  async function handleRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending) {
      return;
    }
    setError(null);
    setSending(true);
    try {
      const result = await onRequest(newEmail.trim(), currentPassword);
      if (result.ok) {
        setStep('code');
      } else {
        setError(result.message);
      }
    } finally {
      setSending(false);
    }
  }

  async function handleConfirm(value: string) {
    setError(null);
    const result = await onConfirm(value);
    if (result.ok) {
      setStep('fait');
    } else {
      setError(result.message);
      setCode('');
    }
  }

  if (step === 'fait') {
    return (
      <p className={cn('text-sm font-medium text-stock-available', className)}>
        Adresse e-mail changée.
      </p>
    );
  }

  if (step === 'code') {
    return (
      <div className={cn('space-y-4', className)}>
        <p className="text-sm text-stock-order">
          Un code a été envoyé à {newEmail}.
        </p>
        <OtpInput value={code} onChange={setCode} onComplete={handleConfirm} error={error ?? undefined} />
      </div>
    );
  }

  return (
    <form
      noValidate
      onSubmit={handleRequest}
      className={cn('space-y-4 rounded-ui border border-line bg-white p-4', className)}
    >
      <h2 className="font-display text-title font-semibold text-brand-navy">
        Changer d’adresse e-mail
      </h2>
      <div className="space-y-1">
        <label htmlFor={`${uid}-email`} className="block font-semibold">
          Nouvelle adresse e-mail
        </label>
        <Input
          id={`${uid}-email`}
          name="newEmail"
          type="email"
          inputMode="email"
          autoComplete="username"
          autoCapitalize="none"
          value={newEmail}
          onChange={(event) => setNewEmail(event.target.value)}
          required
        />
      </div>
      <PasswordInput
        id={`${uid}-password`}
        name="currentPassword"
        label="Mot de passe actuel"
        autoComplete="current-password"
        maxLength={128}
        value={currentPassword}
        onChange={(event) => setCurrentPassword(event.target.value)}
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
        className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-ui bg-brand-navy px-4 py-2 text-base font-semibold text-white transition-[transform,opacity] active:scale-[0.98] disabled:pointer-events-none disabled:opacity-60"
      >
        {sending ? 'Envoi…' : 'Recevoir un code'}
      </button>
    </form>
  );
}
