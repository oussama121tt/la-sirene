'use client';

import { Input } from '@la-sirene/ui/input';
import { PasswordInput } from '@la-sirene/ui/password-input';
import { cn } from '@la-sirene/ui/cn';
import Link from 'next/link';
import { useId, useState, type FormEvent } from 'react';

export interface LoginValues {
  email: string;
  password: string;
}

export type LoginResult = { ok: true } | { ok: false; message: string };

export interface LoginFormProps {
  onSubmit: (values: LoginValues) => Promise<LoginResult>;
  className?: string;
}

/** E-mail et mot de passe ; message unique si l'un des deux est incorrect. */
export function LoginForm({ onSubmit, className }: LoginFormProps) {
  const uid = useId();
  const [email, setEmail] = useState('');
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
      const result = await onSubmit({ email: email.trim(), password });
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

      <PasswordInput
        id={`${uid}-password`}
        name="password"
        label="Mot de passe"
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

      <Link
        href="/mot-de-passe-oublie"
        className="inline-block text-sm font-semibold text-brand-teal underline focus-visible:ring-2 focus-visible:ring-brand-teal"
      >
        Mot de passe oublié ?
      </Link>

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
        {sending ? 'Connexion…' : 'Se connecter'}
      </button>
    </form>
  );
}
