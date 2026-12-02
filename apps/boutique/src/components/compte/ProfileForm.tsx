'use client';

import { Input } from '@la-sirene/ui/input';
import { cn } from '@la-sirene/ui/cn';
import { useId, useRef, useState, type FormEvent } from 'react';
import { formatTunisianPhone } from '../../lib/commande/phone';
import type { CustomerProfile } from './types';

export interface ProfileValues {
  fullName: string;
  email: string | null;
}

export interface ProfileErrors {
  fullName?: string;
  email?: string;
}

export type ProfileResult =
  | { ok: true }
  | { ok: false; errors?: ProfileErrors; message?: string };

export interface ProfileFormProps {
  initial: CustomerProfile;
  onSubmit: (values: ProfileValues) => Promise<ProfileResult>;
  className?: string;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Nom, e-mail et téléphone en lecture seule. */
export function ProfileForm({
  initial,
  onSubmit,
  className,
}: ProfileFormProps) {
  const uid = useId();
  const [fullName, setFullName] = useState(initial.fullName ?? '');
  const [email, setEmail] = useState(initial.email ?? '');
  const [errors, setErrors] = useState<ProfileErrors>({});
  const [message, setMessage] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const nameField = useRef<HTMLInputElement>(null);
  const emailField = useRef<HTMLInputElement>(null);

  function updateName(value: string) {
    setFullName(value);
    setSuccess(false);
    setErrors((current) => ({ ...current, fullName: undefined }));
  }

  function updateEmail(value: string) {
    setEmail(value);
    setSuccess(false);
    setErrors((current) => ({ ...current, email: undefined }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) {
      return;
    }
    setMessage(null);
    setSuccess(false);

    const name = fullName.trim();
    const mail = email.trim();
    const nextErrors: ProfileErrors = {};
    if (name.length < 2 || name.length > 80) {
      nextErrors.fullName = 'Indiquez votre nom et prénom (2 à 80 caractères).';
    }
    if (mail !== '' && !EMAIL.test(mail)) {
      nextErrors.email = 'Adresse e-mail invalide.';
    }
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      (nextErrors.fullName ? nameField : emailField).current?.focus();
      return;
    }

    setSubmitting(true);
    try {
      const result = await onSubmit({ fullName: name, email: mail || null });
      if (result.ok) {
        setSuccess(true);
      } else {
        setErrors(result.errors ?? {});
        setMessage(result.message ?? null);
      }
    } finally {
      setSubmitting(false);
    }
  }

  const error = (field: keyof ProfileErrors) =>
    errors[field] ? (
      <p
        id={`${uid}-${field}-error`}
        className="text-sm font-medium text-brand-orange-dark"
      >
        {errors[field]}
      </p>
    ) : null;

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
        Mes informations
      </h2>

      <div className="space-y-1">
        <label
          htmlFor={`${uid}-name`}
          className="block text-sm font-semibold text-ink"
        >
          Nom et prénom
        </label>
        <Input
          ref={nameField}
          id={`${uid}-name`}
          name="fullName"
          autoComplete="name"
          maxLength={80}
          value={fullName}
          aria-invalid={errors.fullName ? true : undefined}
          aria-describedby={
            errors.fullName ? `${uid}-fullName-error` : undefined
          }
          onChange={(event) => updateName(event.target.value)}
        />
        {error('fullName')}
      </div>

      <div className="space-y-1">
        <label
          htmlFor={`${uid}-email`}
          className="block text-sm font-semibold text-ink"
        >
          E-mail (facultatif)
        </label>
        <Input
          ref={emailField}
          id={`${uid}-email`}
          name="email"
          type="email"
          inputMode="email"
          autoComplete="email"
          value={email}
          aria-invalid={errors.email ? true : undefined}
          aria-describedby={errors.email ? `${uid}-email-error` : undefined}
          onChange={(event) => updateEmail(event.target.value)}
        />
        {error('email')}
      </div>

      <div className="space-y-1">
        <span className="block text-sm font-semibold text-ink">Téléphone</span>
        <p className="flex min-h-11 items-center rounded-ui border border-line bg-surface px-3 text-ink">
          {formatTunisianPhone(initial.phone)}
        </p>
        <p className="text-xs text-stock-order">
          Pour changer de numéro, contactez-nous.
        </p>
      </div>

      {message && (
        <p role="alert" className="text-sm font-medium text-brand-orange-dark">
          {message}
        </p>
      )}
      <p aria-live="polite" className="min-h-0">
        {success && (
          <span className="text-sm font-medium text-stock-available">
            Informations enregistrées
          </span>
        )}
      </p>

      <button
        type="submit"
        disabled={submitting}
        className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-ui bg-brand-navy px-4 py-2 text-base font-semibold text-white transition-[transform,opacity] active:scale-[0.98] disabled:pointer-events-none disabled:opacity-60"
      >
        {submitting && (
          <span
            aria-hidden="true"
            className="size-4 animate-spin rounded-full border-2 border-current border-r-transparent"
          />
        )}
        {submitting ? 'Enregistrement…' : 'Enregistrer'}
      </button>
    </form>
  );
}
