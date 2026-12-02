'use client';

import { Button } from '@la-sirene/ui/button';
import { Input } from '@la-sirene/ui/input';
import { cn } from '@la-sirene/ui/cn';
import { useId, useRef, useState, type FormEvent } from 'react';
import { GOVERNORATES } from '../../lib/commande/governorates';
import { normalizeTunisianPhone } from '../../lib/commande/phone';
import {
  validateDelivery,
  type DeliveryErrors,
} from '../../lib/commande/validate-delivery';
import type { DeliveryAddress } from './types';

export type DeliveryResult =
  | { ok: true }
  | { ok: false; errors?: DeliveryErrors; message?: string };

export interface DeliveryFormProps {
  initialValues?: Partial<DeliveryAddress>;
  onSubmit: (values: DeliveryAddress) => Promise<DeliveryResult>;
  submitLabel?: string;
  className?: string;
}

const FIELD_ORDER: (keyof DeliveryAddress)[] = [
  'fullName',
  'phone',
  'governorate',
  'city',
  'address',
  'note',
];

const FIELD_CLASSES =
  'block w-full rounded-ui border border-ink/60 bg-white px-3 text-base text-ink aria-invalid:border-brand-orange-dark';

/** Formulaire d'adresse : validation locale, puis erreurs du serveur. */
export function DeliveryForm({
  initialValues,
  onSubmit,
  submitLabel = 'Continuer',
  className,
}: DeliveryFormProps) {
  const uid = useId();
  const [values, setValues] = useState<DeliveryAddress>({
    fullName: '',
    phone: '',
    governorate: '',
    city: '',
    address: '',
    note: '',
    ...initialValues,
  });
  const [errors, setErrors] = useState<DeliveryErrors>({});
  const [message, setMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const fields = useRef<
    Partial<
      Record<
        keyof DeliveryAddress,
        HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement | null
      >
    >
  >({});

  const fieldId = (field: keyof DeliveryAddress) => `${uid}-${field}`;
  const errorId = (field: keyof DeliveryAddress) => `${uid}-${field}-error`;

  function describedBy(field: keyof DeliveryAddress, helpId?: string) {
    return (
      [errors[field] ? errorId(field) : null, helpId]
        .filter(Boolean)
        .join(' ') || undefined
    );
  }

  function update(field: keyof DeliveryAddress, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
  }

  function validateField(field: keyof DeliveryAddress) {
    const nextErrors = validateDelivery(values);
    setErrors((current) => {
      const next = { ...current };
      if (nextErrors[field]) {
        next[field] = nextErrors[field];
      } else {
        delete next[field];
      }
      return next;
    });
  }

  function focusFirstError(nextErrors: DeliveryErrors) {
    const field = FIELD_ORDER.find((name) => nextErrors[name]);
    if (field) {
      fields.current[field]?.focus();
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) {
      return;
    }
    setMessage(null);

    const normalized: DeliveryAddress = {
      fullName: values.fullName.trim(),
      phone: normalizeTunisianPhone(values.phone) ?? values.phone,
      governorate: values.governorate,
      city: values.city.trim(),
      address: values.address.trim(),
      note: (values.note ?? '').trim() || undefined,
    };

    const nextErrors = validateDelivery(normalized);
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      focusFirstError(nextErrors);
      return;
    }

    setErrors({});
    setSubmitting(true);
    try {
      const result = await onSubmit(normalized);
      if (!result.ok) {
        const serverErrors = result.errors ?? {};
        setErrors(serverErrors);
        setMessage(result.message ?? null);
        if (Object.keys(serverErrors).length > 0) {
          focusFirstError(serverErrors);
        }
      }
    } finally {
      setSubmitting(false);
    }
  }

  const error = (field: keyof DeliveryAddress) =>
    errors[field] ? (
      <p
        id={errorId(field)}
        className="text-sm font-medium text-brand-orange-dark"
      >
        {errors[field]}
      </p>
    ) : null;

  return (
    <form
      noValidate
      onSubmit={handleSubmit}
      className={cn('space-y-4', className)}
    >
      <div className="space-y-1">
        <label
          htmlFor={fieldId('fullName')}
          className="block text-sm font-semibold text-ink"
        >
          Nom et prénom
        </label>
        <Input
          ref={(node) => {
            fields.current.fullName = node;
          }}
          id={fieldId('fullName')}
          name="fullName"
          autoComplete="name"
          value={values.fullName}
          aria-invalid={errors.fullName ? true : undefined}
          aria-describedby={describedBy('fullName')}
          onChange={(event) => update('fullName', event.target.value)}
          onBlur={() => validateField('fullName')}
        />
        {error('fullName')}
      </div>

      <div className="space-y-1">
        <label
          htmlFor={fieldId('phone')}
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
            ref={(node) => {
              fields.current.phone = node;
            }}
            id={fieldId('phone')}
            name="phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel-national"
            value={values.phone}
            aria-invalid={errors.phone ? true : undefined}
            aria-describedby={describedBy('phone')}
            onChange={(event) => update('phone', event.target.value)}
            onBlur={() => validateField('phone')}
            className="min-w-0 flex-1 rounded-l-none"
          />
        </div>
        {error('phone')}
      </div>

      <div className="space-y-1">
        <label
          htmlFor={fieldId('governorate')}
          className="block text-sm font-semibold text-ink"
        >
          Gouvernorat
        </label>
        <select
          ref={(node) => {
            fields.current.governorate = node;
          }}
          id={fieldId('governorate')}
          name="governorate"
          autoComplete="address-level1"
          value={values.governorate}
          aria-invalid={errors.governorate ? true : undefined}
          aria-describedby={describedBy('governorate')}
          onChange={(event) => update('governorate', event.target.value)}
          onBlur={() => validateField('governorate')}
          className={cn(FIELD_CLASSES, 'min-h-11')}
        >
          <option value="">Choisissez votre gouvernorat</option>
          {GOVERNORATES.map((governorate) => (
            <option key={governorate} value={governorate}>
              {governorate}
            </option>
          ))}
        </select>
        {error('governorate')}
      </div>

      <div className="space-y-1">
        <label
          htmlFor={fieldId('city')}
          className="block text-sm font-semibold text-ink"
        >
          Ville ou délégation
        </label>
        <Input
          ref={(node) => {
            fields.current.city = node;
          }}
          id={fieldId('city')}
          name="city"
          autoComplete="address-level2"
          value={values.city}
          aria-invalid={errors.city ? true : undefined}
          aria-describedby={describedBy('city')}
          onChange={(event) => update('city', event.target.value)}
          onBlur={() => validateField('city')}
        />
        {error('city')}
      </div>

      <div className="space-y-1">
        <label
          htmlFor={fieldId('address')}
          className="block text-sm font-semibold text-ink"
        >
          Adresse
        </label>
        <textarea
          ref={(node) => {
            fields.current.address = node;
          }}
          id={fieldId('address')}
          name="address"
          rows={2}
          autoComplete="street-address"
          value={values.address}
          aria-invalid={errors.address ? true : undefined}
          aria-describedby={describedBy('address', `${uid}-address-help`)}
          onChange={(event) => update('address', event.target.value)}
          onBlur={() => validateField('address')}
          className={cn(FIELD_CLASSES, 'min-h-16 py-2')}
        />
        <p id={`${uid}-address-help`} className="text-xs text-stock-order">
          Rue, numéro, repère (près de…)
        </p>
        {error('address')}
      </div>

      <div className="space-y-1">
        <div className="flex items-baseline justify-between gap-2">
          <label
            htmlFor={fieldId('note')}
            className="block text-sm font-semibold text-ink"
          >
            Note pour le livreur (facultative)
          </label>
          <span
            aria-hidden="true"
            className="text-xs tabular-nums text-stock-order"
          >
            {(values.note ?? '').length} / 300
          </span>
        </div>
        <textarea
          ref={(node) => {
            fields.current.note = node;
          }}
          id={fieldId('note')}
          name="note"
          rows={2}
          maxLength={300}
          value={values.note ?? ''}
          aria-invalid={errors.note ? true : undefined}
          aria-describedby={describedBy('note')}
          onChange={(event) => update('note', event.target.value)}
          onBlur={() => validateField('note')}
          className={cn(FIELD_CLASSES, 'min-h-16 py-2')}
        />
        {error('note')}
      </div>

      {message && (
        <p role="alert" className="text-sm font-medium text-brand-orange-dark">
          {message}
        </p>
      )}

      <div className="sticky bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-10 border-t border-line bg-surface py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] lg:static lg:border-0 lg:bg-transparent lg:p-0">
        <Button
          type="submit"
          size="lg"
          fullWidth
          disabled={submitting}
          className="min-h-13"
        >
          {submitting ? 'Envoi…' : submitLabel}
        </Button>
      </div>
    </form>
  );
}
