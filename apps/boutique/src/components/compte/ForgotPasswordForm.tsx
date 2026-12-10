'use client';

import { Input } from '@la-sirene/ui/input';
import { cn } from '@la-sirene/ui/cn';
import { useId, useState, type FormEvent } from 'react';

export interface ForgotPasswordFormProps {
  onSubmit: (email: string) => Promise<void>;
  className?: string;
}

/** Toujours le même message, que l'adresse existe ou non. */
export function ForgotPasswordForm({
  onSubmit,
  className,
}: ForgotPasswordFormProps) {
  const uid = useId();
  const [email, setEmail] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending) {
      return;
    }
    setSending(true);
    try {
      await onSubmit(email.trim());
      setSent(true);
    } finally {
      setSending(false);
    }
  }

  if (sent) {
    return (
      <p className={cn('text-sm text-ink', className)}>
        Si cette adresse correspond à un compte, un lien de réinitialisation
        vient d’être envoyé. Il est valable 30 minutes.
      </p>
    );
  }

  return (
    <form
      noValidate
      onSubmit={handleSubmit}
      className={cn('space-y-4', className)}
    >
      <div className="space-y-1">
        <label htmlFor={`${uid}-email`} className="block font-semibold">
          E-mail
        </label>
        <Input
          id={`${uid}-email`}
          name="email"
          type="email"
          inputMode="email"
          autoComplete="username"
          autoCapitalize="none"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          required
        />
      </div>
      <button
        type="submit"
        disabled={sending}
        className="inline-flex min-h-13 w-full items-center justify-center gap-2 rounded-ui bg-brand-navy px-4 py-2 text-base font-semibold text-white transition-[transform,opacity] active:scale-[0.98] disabled:pointer-events-none disabled:opacity-60"
      >
        {sending ? 'Envoi…' : 'Recevoir le lien'}
      </button>
    </form>
  );
}
