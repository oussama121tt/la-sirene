'use client';

import { Button } from '@la-sirene/ui/button';
import { Input } from '@la-sirene/ui/input';
import { PasswordInput } from '@la-sirene/ui/password-input';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { api, ApiError } from '../lib/api';
import { errorMessage } from '../lib/error-message';
import { useHydrated } from '../lib/use-hydrated';
import { Alert } from './alert';

export function LoginForm() {
  const router = useRouter();
  const hydrated = useHydrated();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setPending(true);
    setError(null);
    try {
      await api('/api/admin/auth/login', {
        method: 'POST',
        body: { email: form.get('email'), password: form.get('password') },
        redirectOn401: false,
      });
      router.replace('/tableau-de-bord');
    } catch (cause) {
      // 400 : e-mail mal formé. Même réponse qu'un mauvais mot de passe.
      const badCredentials =
        cause instanceof ApiError &&
        (cause.kind === 'unauthorized' || cause.kind === 'invalid');
      setError(
        badCredentials
          ? 'Identifiants invalides. Vérifiez votre e-mail et votre mot de passe.'
          : errorMessage(cause),
      );
      setPending(false);
    }
  }

  return (
    // method="post" : jamais de mot de passe dans l'adresse de la page.
    <form method="post" onSubmit={submit} className="space-y-4">
      {error && <Alert>{error}</Alert>}
      <div className="space-y-1">
        <label htmlFor="email" className="block font-semibold">
          Adresse e-mail
        </label>
        <Input
          id="email"
          name="email"
          type="email"
          inputMode="email"
          autoComplete="username"
          autoCapitalize="none"
          required
        />
      </div>
      <PasswordInput
        id="password"
        name="password"
        label="Mot de passe"
        autoComplete="current-password"
        maxLength={128}
        required
      />
      <Button
        type="submit"
        size="lg"
        fullWidth
        loading={pending}
        disabled={!hydrated}
      >
        {pending ? 'Connexion…' : 'Se connecter'}
      </Button>
    </form>
  );
}
