'use client';

import { Button } from '@la-sirene/ui/button';
import { cn } from '@la-sirene/ui/cn';
import { Input } from '@la-sirene/ui/input';
import { PasswordInput } from '@la-sirene/ui/password-input';
import { useState, type FormEvent } from 'react';
import { api, ApiError } from '../lib/api';
import { errorMessage } from '../lib/error-message';
import { passwordRules } from '../lib/password-rules';
import { useHydrated } from '../lib/use-hydrated';
import { Alert } from './alert';

export function PasswordForm() {
  const hydrated = useHydrated();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [code, setCode] = useState('');
  // Le code n'est demandé qu'une fois les trois champs valides.
  const [codeSent, setCodeSent] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const rules = passwordRules(newPassword);
  const valid = rules.every((rule) => rule.met);

  async function sendCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setDone(false);
    if (!valid) {
      setError('Le nouveau mot de passe ne respecte pas toutes les règles.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Les deux mots de passe ne correspondent pas.');
      return;
    }
    if (newPassword === currentPassword) {
      setError('Le nouveau mot de passe doit être différent de l’actuel.');
      return;
    }
    setPending(true);
    setError(null);
    try {
      await api('/api/admin/auth/password/code', {
        method: 'POST',
        body: { currentPassword },
      });
      setCodeSent(true);
    } catch (cause) {
      // Les messages 400 de l'API sont rédigés pour l'utilisateur.
      setError(
        cause instanceof ApiError && cause.kind === 'invalid'
          ? cause.message
          : errorMessage(cause),
      );
    } finally {
      setPending(false);
    }
  }

  async function confirm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);
    try {
      await api('/api/admin/auth/password', {
        method: 'POST',
        body: { currentPassword, newPassword, confirmPassword, code },
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setCode('');
      setCodeSent(false);
      setDone(true);
    } catch (cause) {
      // Les messages 400 de l'API sont rédigés pour l'utilisateur.
      setError(
        cause instanceof ApiError && cause.kind === 'invalid'
          ? cause.message
          : errorMessage(cause),
      );
    } finally {
      setPending(false);
    }
  }

  if (codeSent) {
    return (
      <form method="post" onSubmit={confirm} className="space-y-4">
        {error && <Alert>{error}</Alert>}
        <Alert tone="success">
          Un code de confirmation a été envoyé par e-mail. Il est valable 10
          minutes.
        </Alert>
        <div className="space-y-1">
          <label htmlFor="password-change-code" className="block font-semibold">
            Code reçu par e-mail
          </label>
          <Input
            id="password-change-code"
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            autoComplete="one-time-code"
            maxLength={6}
            required
            value={code}
            onChange={(event) => setCode(event.target.value)}
          />
        </div>
        <div className="flex gap-3">
          <Button
            type="submit"
            size="lg"
            fullWidth
            loading={pending}
            disabled={!hydrated}
          >
            Confirmer
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="lg"
            onClick={() => {
              setCodeSent(false);
              setCode('');
              setError(null);
            }}
          >
            Annuler
          </Button>
        </div>
      </form>
    );
  }

  return (
    <form method="post" onSubmit={sendCode} className="space-y-4">
      {error && <Alert>{error}</Alert>}
      {done && (
        <Alert tone="success">
          Mot de passe modifié. Vos autres appareils ont été déconnectés.
        </Alert>
      )}
      <PasswordInput
        id="current-password"
        label="Mot de passe actuel"
        autoComplete="current-password"
        maxLength={128}
        required
        value={currentPassword}
        onChange={(event) => setCurrentPassword(event.target.value)}
      />
      <div className="space-y-2">
        <PasswordInput
          id="new-password"
          label="Nouveau mot de passe"
          autoComplete="new-password"
          required
          aria-describedby="password-rules"
          aria-invalid={newPassword !== '' && !valid}
          value={newPassword}
          onChange={(event) => setNewPassword(event.target.value)}
        />
        <ul id="password-rules" aria-live="polite" className="space-y-1">
          {rules.map((rule) => (
            <li
              key={rule.label}
              data-met={rule.met}
              className={cn(
                'flex gap-2',
                rule.met ? 'text-stock-available' : 'text-stock-order',
              )}
            >
              <span aria-hidden="true">{rule.met ? '✓' : '○'}</span>
              <span>
                {rule.label}
                <span className="sr-only">
                  {rule.met ? ' : respectée' : ' : non respectée'}
                </span>
              </span>
            </li>
          ))}
        </ul>
      </div>
      <PasswordInput
        id="confirm-password"
        label="Confirmer le nouveau mot de passe"
        autoComplete="new-password"
        aria-invalid={confirmPassword !== '' && confirmPassword !== newPassword}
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
