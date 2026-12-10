'use client';

import { Button } from '@la-sirene/ui/button';
import { Input } from '@la-sirene/ui/input';
import { useState, type FormEvent } from 'react';
import { api } from '../lib/api';
import { errorMessage } from '../lib/error-message';
import { useHydrated } from '../lib/use-hydrated';
import { Alert } from './alert';

export function ForgotPasswordForm() {
  const hydrated = useHydrated();
  const [email, setEmail] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);
    try {
      await api('/api/admin/auth/mot-de-passe-oublie', {
        method: 'POST',
        body: { email },
        redirectOn401: false,
      });
      setSent(true);
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setPending(false);
    }
  }

  if (sent) {
    return (
      <Alert tone="success">
        Si cette adresse correspond à un compte, un lien de réinitialisation
        vient d’être envoyé. Il est valable 30 minutes.
      </Alert>
    );
  }

  return (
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
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          required
        />
      </div>
      <Button
        type="submit"
        size="lg"
        fullWidth
        loading={pending}
        disabled={!hydrated}
      >
        Recevoir le lien
      </Button>
    </form>
  );
}
