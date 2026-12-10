'use client';

import { Button } from '@la-sirene/ui/button';
import { PasswordInput } from '@la-sirene/ui/password-input';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { api, ApiError } from '../lib/api';
import { errorMessage } from '../lib/error-message';
import { useHydrated } from '../lib/use-hydrated';
import { Alert } from './alert';

export function ResetPasswordForm({ token }: { token: string }) {
  const router = useRouter();
  const hydrated = useHydrated();
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (password !== confirmPassword) {
      setError('Les deux mots de passe ne correspondent pas.');
      return;
    }
    setPending(true);
    setError(null);
    try {
      await api('/api/admin/auth/reinitialiser-mot-de-passe', {
        method: 'POST',
        body: { token, password, confirmPassword },
        redirectOn401: false,
      });
      setDone(true);
      setTimeout(() => router.replace('/login'), 1500);
    } catch (cause) {
      setError(
        cause instanceof ApiError && cause.kind === 'invalid'
          ? cause.message
          : errorMessage(cause),
      );
      setPending(false);
    }
  }

  if (done) {
    return (
      <Alert tone="success">
        Mot de passe changé. Vous pouvez vous connecter.
      </Alert>
    );
  }

  return (
    <form method="post" onSubmit={submit} className="space-y-4">
      {error && <Alert>{error}</Alert>}
      <PasswordInput
        id="password"
        label="Nouveau mot de passe"
        autoComplete="new-password"
        maxLength={128}
        required
        value={password}
        onChange={(event) => setPassword(event.target.value)}
      />
      <PasswordInput
        id="confirm-password"
        label="Confirmer le mot de passe"
        autoComplete="new-password"
        maxLength={128}
        required
        value={confirmPassword}
        onChange={(event) => setConfirmPassword(event.target.value)}
      />
      <Button
        type="submit"
        size="lg"
        fullWidth
        loading={pending}
        disabled={!hydrated}
      >
        Changer le mot de passe
      </Button>
    </form>
  );
}
