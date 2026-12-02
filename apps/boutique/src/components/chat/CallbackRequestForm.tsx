'use client';

import { Button } from '@la-sirene/ui/button';
import { Input } from '@la-sirene/ui/input';
import { cn } from '@la-sirene/ui/cn';
import { useId, useState, type FormEvent } from 'react';
import {
  formatTunisianPhone,
  normalizeTunisianPhone,
} from '../../lib/commande/phone';

export type CallbackSlot = 'asap' | 'morning' | 'afternoon';

export interface CallbackValues {
  name: string | null;
  /** 8 chiffres, sans indicatif. */
  phone: string;
  slot: CallbackSlot;
  message: string | null;
}

export type CallbackResult =
  | { ok: true }
  | { ok: false; message: string };

export interface CallbackRequestFormProps {
  onSubmit: (values: CallbackValues) => Promise<CallbackResult>;
  defaultName?: string;
  className?: string;
}

const SLOTS: { value: CallbackSlot; label: string }[] = [
  { value: 'asap', label: 'Dès que possible' },
  { value: 'morning', label: 'Matin 9 h-12 h' },
  { value: 'afternoon', label: 'Après-midi 14 h-18 h' },
];

const CONTROL =
  'min-h-11 w-full rounded-ui border border-ink/60 bg-white px-3 text-base text-ink aria-invalid:border-brand-orange-dark';

/** Demande de rappel par la boutique, sans promesse de délai précis. */
export function CallbackRequestForm({
  onSubmit,
  defaultName = '',
  className,
}: CallbackRequestFormProps) {
  const uid = useId();
  const [name, setName] = useState(defaultName);
  const [phone, setPhone] = useState('');
  const [slot, setSlot] = useState<CallbackSlot>('asap');
  const [message, setMessage] = useState('');
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [sentPhone, setSentPhone] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) {
      return;
    }

    const normalized = normalizeTunisianPhone(phone);
    if (!normalized) {
      setPhoneError(
        'Numéro invalide : 8 chiffres, par exemple 22 345 678.',
      );
      return;
    }

    setPhoneError(null);
    setError(null);
    setSubmitting(true);
    try {
      const result = await onSubmit({
        name: name.trim() === '' ? null : name.trim(),
        phone: normalized,
        slot,
        message: message.trim() === '' ? null : message.trim(),
      });
      if (result.ok) {
        setSentPhone(normalized);
      } else {
        setError(result.message);
      }
    } finally {
      setSubmitting(false);
    }
  }

  const phoneId = `${uid}-phone`;
  const slotId = `${uid}-slot`;
  const messageId = `${uid}-message`;
  const nameId = `${uid}-name`;

  if (sentPhone) {
    return (
      <div
        role="status"
        className={cn(
          'space-y-2 rounded-ui border border-stock-available bg-white p-4',
          className,
        )}
      >
        <p className="font-semibold text-stock-available">
          C’est noté, nous vous rappelons au {formatTunisianPhone(sentPhone)}.
        </p>
        <p className="text-sm text-stock-order">
          La boutique vous appelle pendant le créneau choisi.
        </p>
      </div>
    );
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
      <h2 className="font-display text-heading font-semibold text-brand-navy">
        Être rappelé par la boutique
      </h2>

      <div className="space-y-1">
        <label htmlFor={nameId} className="block text-sm font-semibold text-ink">
          Nom (facultatif)
        </label>
        <Input
          id={nameId}
          name="name"
          autoComplete="name"
          maxLength={80}
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
      </div>

      <div className="space-y-1">
        <label
          htmlFor={phoneId}
          className="block text-sm font-semibold text-ink"
        >
          Téléphone
        </label>
        <div className="flex items-stretch">
          <span
            aria-hidden="true"
            className="inline-flex min-h-11 items-center rounded-l-ui border border-r-0 border-ink/60 bg-surface px-3 text-base text-stock-order"
          >
            +216
          </span>
          <Input
            id={phoneId}
            name="phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel-national"
            value={phone}
            aria-invalid={phoneError ? true : undefined}
            aria-describedby={phoneError ? `${phoneId}-error` : undefined}
            onChange={(event) => setPhone(event.target.value)}
            className="min-w-0 flex-1 rounded-l-none"
          />
        </div>
        {phoneError && (
          <p
            id={`${phoneId}-error`}
            className="text-sm font-medium text-brand-orange-dark"
          >
            {phoneError}
          </p>
        )}
      </div>

      <div className="space-y-1">
        <label
          htmlFor={slotId}
          className="block text-sm font-semibold text-ink"
        >
          Créneau
        </label>
        <select
          id={slotId}
          name="slot"
          value={slot}
          onChange={(event) => setSlot(event.target.value as CallbackSlot)}
          className={cn(CONTROL, 'min-h-11')}
        >
          {SLOTS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </div>

      <div className="space-y-1">
        <label
          htmlFor={messageId}
          className="block text-sm font-semibold text-ink"
        >
          Message (facultatif)
        </label>
        <textarea
          id={messageId}
          name="message"
          rows={2}
          maxLength={200}
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          className={cn(CONTROL, 'min-h-16 py-2')}
        />
      </div>

      {error && (
        <p role="alert" className="text-sm font-medium text-brand-orange-dark">
          {error}
        </p>
      )}

      <Button type="submit" fullWidth loading={submitting}>
        {submitting ? 'Envoi…' : 'Demander un rappel'}
      </Button>
    </form>
  );
}
