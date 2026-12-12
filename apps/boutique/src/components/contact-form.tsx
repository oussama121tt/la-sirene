'use client';

import { Button } from '@la-sirene/ui/button';
import { useId, useState, type FormEvent } from 'react';
import { sendContactMessage } from '../lib/compte/account-api';
import { useHumanCheck } from './human-check';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE = /^[\d\s+().-]{8,20}$/;
const FIELD =
  'w-full rounded-ui border border-ink/60 bg-white px-3 text-base text-ink aria-invalid:border-brand-orange-dark';

/** Écrire à la boutique : nom, e-mail ou téléphone, message. */
export function ContactForm() {
  const nameId = useId();
  const contactId = useId();
  const messageId = useId();
  const human = useHumanCheck();
  const [name, setName] = useState('');
  const [contact, setContact] = useState('');
  const [message, setMessage] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending) return;
    const found: Record<string, string> = {};
    if (name.trim().length < 2) found.name = 'Indiquez votre nom.';
    const how = contact.trim();
    if (!(EMAIL.test(how) || PHONE.test(how))) {
      found.contact = 'Indiquez une adresse e-mail ou un numéro de téléphone.';
    }
    if (message.trim().length < 10) {
      found.message = 'Écrivez votre message (10 caractères au moins).';
    }
    setErrors(found);
    setError(null);
    if (Object.keys(found).length > 0) return;

    setSending(true);
    const result = await sendContactMessage({
      name: name.trim(),
      contact: how,
      message: message.trim(),
      ...human.read(),
    });
    setSending(false);
    if (result.ok) {
      setDone(true);
    } else {
      setError(result.message);
    }
  }

  if (done) {
    return (
      <p
        role="status"
        className="rounded-ui border border-line bg-white p-4 font-semibold text-brand-navy"
      >
        Merci, votre message est envoyé. Nous vous répondons dès que possible.
      </p>
    );
  }

  return (
    <form
      noValidate
      onSubmit={handleSubmit}
      className="relative space-y-4 rounded-ui border border-line bg-white p-4"
    >
      {human.field}
      <label htmlFor={nameId} className="block space-y-1">
        <span className="text-sm font-semibold text-ink">Votre nom</span>
        <input
          id={nameId}
          value={name}
          onChange={(event) => setName(event.target.value)}
          autoComplete="name"
          maxLength={80}
          aria-invalid={errors.name ? true : undefined}
          aria-describedby={errors.name ? `${nameId}-e` : undefined}
          className={`${FIELD} min-h-11`}
        />
        {errors.name && (
          <span
            id={`${nameId}-e`}
            className="block text-sm font-medium text-brand-orange-dark"
          >
            {errors.name}
          </span>
        )}
      </label>

      <label htmlFor={contactId} className="block space-y-1">
        <span className="text-sm font-semibold text-ink">
          Votre e-mail ou votre téléphone
        </span>
        <input
          id={contactId}
          value={contact}
          onChange={(event) => setContact(event.target.value)}
          autoComplete="email"
          inputMode="email"
          maxLength={254}
          aria-invalid={errors.contact ? true : undefined}
          aria-describedby={errors.contact ? `${contactId}-e` : undefined}
          className={`${FIELD} min-h-11`}
        />
        {errors.contact && (
          <span
            id={`${contactId}-e`}
            className="block text-sm font-medium text-brand-orange-dark"
          >
            {errors.contact}
          </span>
        )}
      </label>

      <label htmlFor={messageId} className="block space-y-1">
        <span className="text-sm font-semibold text-ink">Votre message</span>
        <textarea
          id={messageId}
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          rows={5}
          maxLength={2000}
          aria-invalid={errors.message ? true : undefined}
          aria-describedby={errors.message ? `${messageId}-e` : undefined}
          className={`${FIELD} py-2`}
        />
        {errors.message && (
          <span
            id={`${messageId}-e`}
            className="block text-sm font-medium text-brand-orange-dark"
          >
            {errors.message}
          </span>
        )}
      </label>

      <p className="text-sm text-stock-order">
        Les liens ne sont pas acceptés dans le message.
      </p>
      {error && (
        <p role="alert" className="text-sm font-medium text-brand-orange-dark">
          {error}
        </p>
      )}
      <Button
        type="submit"
        size="lg"
        disabled={sending}
        className="w-full sm:w-auto"
      >
        {sending ? 'Envoi…' : 'Envoyer le message'}
      </Button>
    </form>
  );
}
