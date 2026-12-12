'use client';

import { Input } from '@la-sirene/ui/input';
import { PasswordInput } from '@la-sirene/ui/password-input';
import { cn } from '@la-sirene/ui/cn';
import { useHumanCheck, type HumanFields } from '../human-check';
import { useId, useState, type FormEvent } from 'react';
import { normalizeTunisianPhone } from '@la-sirene/format/phone';

export interface RegisterValues {
  fullName: string;
  email: string;
  phone: string | null;
  password: string;
  confirmPassword: string;
}

export type RegisterResult = { ok: true } | { ok: false; message: string };

export interface RegisterFormProps {
  onSubmit: (
    values: RegisterValues,
    human?: HumanFields,
  ) => Promise<RegisterResult>;
  initialEmail?: string;
  className?: string;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Inscription : compte toujours facultatif pour commander. */
export function RegisterForm({
  onSubmit,
  initialEmail = '',
  className,
}: RegisterFormProps) {
  const human = useHumanCheck();
  const uid = useId();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState(initialEmail);
  const [phone, setPhone] = useState('');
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

    const name = fullName.trim();
    if (name.length < 3) {
      setError('Indiquez votre nom et prénom.');
      return;
    }
    if (!EMAIL.test(email.trim())) {
      setError('Adresse e-mail invalide.');
      return;
    }
    const normalizedPhone =
      phone.trim() === '' ? null : normalizeTunisianPhone(phone);
    if (phone.trim() !== '' && normalizedPhone === null) {
      setError('Numéro invalide : 8 chiffres, par exemple 22 345 678.');
      return;
    }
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
      const result = await onSubmit({
        fullName: name,
        email: email.trim(),
        phone: normalizedPhone,
        password,
        confirmPassword,
      }, human.read());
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
      className={cn('relative space-y-4', className)}
    >
      {human.field}
      <div className="space-y-1">
        <label htmlFor={`${uid}-name`} className="block font-semibold">
          Nom et prénom
        </label>
        <Input
          id={`${uid}-name`}
          name="fullName"
          autoComplete="name"
          maxLength={80}
          value={fullName}
          onChange={(event) => setFullName(event.target.value)}
          required
        />
      </div>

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

      <div className="space-y-1">
        <label htmlFor={`${uid}-phone`} className="block font-semibold">
          Téléphone (facultatif)
        </label>
        <Input
          id={`${uid}-phone`}
          name="phone"
          type="tel"
          inputMode="tel"
          autoComplete="tel-national"
          value={phone}
          onChange={(event) => setPhone(event.target.value)}
        />
      </div>

      <PasswordInput
        id={`${uid}-password`}
        name="password"
        label="Mot de passe"
        autoComplete="new-password"
        maxLength={128}
        value={password}
        onChange={(event) => setPassword(event.target.value)}
        required
      />
      <p className="text-xs text-stock-order">
        8 caractères minimum, avec au moins une majuscule et un chiffre.
      </p>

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
        {sending && (
          <span
            aria-hidden="true"
            className="size-4 animate-spin rounded-full border-2 border-current border-r-transparent"
          />
        )}
        {sending ? 'Création…' : 'Créer mon compte'}
      </button>
    </form>
  );
}
