'use client';

import { Input } from '@la-sirene/ui/input';
import { cn } from '@la-sirene/ui/cn';
import { useId, useRef, useState, type FormEvent } from 'react';
import { GOVERNORATES } from '../../lib/commande/governorates';
import { normalizeTunisianPhone } from '../../lib/commande/phone';
import {
  validateDelivery,
  type DeliveryErrors,
} from '../../lib/commande/validate-delivery';
import type { DeliveryAddress } from '../commande/types';

export interface AddressFormValues extends DeliveryAddress {
  /** Libellé court (« Maison », « Travail »). */
  label: string | null;
  isDefault: boolean;
}

export type AddressFormErrors = DeliveryErrors & { label?: string };

/** Champs texte validables : `isDefault` est une case à cocher sans erreur. */
type AddressField = Exclude<keyof AddressFormValues, 'isDefault'>;

export type AddressFormResult =
  | { ok: true }
  | { ok: false; errors?: AddressFormErrors; message?: string };

export interface AddressFormProps {
  initial?: Partial<AddressFormValues>;
  onSubmit: (values: AddressFormValues) => Promise<AddressFormResult>;
  onCancel?: () => void;
  submitLabel?: string;
  className?: string;
}

const FIELD_CLASSES =
  'block w-full rounded-ui border border-ink/60 bg-white px-3 text-base text-ink aria-invalid:border-brand-orange-dark';

const FIELD_ORDER: AddressField[] = [
  'label',
  'fullName',
  'phone',
  'governorate',
  'city',
  'address',
  'note',
];

/** Création ou modification d'une adresse enregistrée. */
export function AddressForm({
  initial,
  onSubmit,
  onCancel,
  submitLabel = 'Enregistrer l’adresse',
  className,
}: AddressFormProps) {
  const uid = useId();
  const [values, setValues] = useState<AddressFormValues>({
    label: initial?.label ?? null,
    isDefault: initial?.isDefault ?? false,
    fullName: initial?.fullName ?? '',
    phone: initial?.phone ?? '',
    governorate: initial?.governorate ?? '',
    city: initial?.city ?? '',
    address: initial?.address ?? '',
    note: initial?.note ?? '',
  });
  const [errors, setErrors] = useState<AddressFormErrors>({});
  const [message, setMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const fields = useRef<
    Partial<
      Record<
        keyof AddressFormValues,
        HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement | null
      >
    >
  >({});

  const fieldId = (field: AddressField) => `${uid}-${field}`;
  const errorId = (field: AddressField) => `${uid}-${field}-error`;

  function update<K extends keyof AddressFormValues>(
    field: K,
    value: AddressFormValues[K],
  ) {
    setValues((current) => ({ ...current, [field]: value }));
  }

  function focusFirstError(nextErrors: AddressFormErrors) {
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

    const label = values.label?.trim() ?? '';
    const normalized: AddressFormValues = {
      label: label || null,
      isDefault: values.isDefault,
      fullName: values.fullName.trim(),
      phone: normalizeTunisianPhone(values.phone) ?? values.phone,
      governorate: values.governorate,
      city: values.city.trim(),
      address: values.address.trim(),
      note: (values.note ?? '').trim() || undefined,
    };

    const nextErrors: AddressFormErrors = {
      ...validateDelivery(normalized),
    };
    if (label.length > 30) {
      nextErrors.label = '30 caractères au maximum.';
    }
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
        setErrors(result.errors ?? {});
        setMessage(result.message ?? null);
      }
    } finally {
      setSubmitting(false);
    }
  }

  const error = (field: AddressField) =>
    errors[field] ? (
      <p
        id={errorId(field)}
        className="text-sm font-medium text-brand-orange-dark"
      >
        {errors[field]}
      </p>
    ) : null;

  const describedBy = (field: AddressField) =>
    errors[field] ? errorId(field) : undefined;

  return (
    <form
      noValidate
      onSubmit={handleSubmit}
      className={cn(
        'space-y-4 rounded-ui border border-line bg-white p-4',
        className,
      )}
    >
      <div className="space-y-1">
        <label
          htmlFor={fieldId('label')}
          className="block text-sm font-semibold text-ink"
        >
          Nom de l’adresse (facultatif)
        </label>
        <Input
          ref={(node) => {
            fields.current.label = node;
          }}
          id={fieldId('label')}
          name="label"
          maxLength={30}
          placeholder="Maison, Travail…"
          value={values.label ?? ''}
          aria-invalid={errors.label ? true : undefined}
          aria-describedby={describedBy('label')}
          onChange={(event) => update('label', event.target.value)}
        />
        {error('label')}
      </div>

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
          aria-describedby={describedBy('address')}
          onChange={(event) => update('address', event.target.value)}
          className={cn(FIELD_CLASSES, 'min-h-16 py-2')}
        />
        {error('address')}
      </div>

      <div className="space-y-1">
        <label
          htmlFor={fieldId('note')}
          className="block text-sm font-semibold text-ink"
        >
          Note pour le livreur (facultative)
        </label>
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
          className={cn(FIELD_CLASSES, 'min-h-16 py-2')}
        />
        {error('note')}
      </div>

      <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm font-semibold text-ink">
        <input
          type="checkbox"
          name="isDefault"
          checked={values.isDefault}
          onChange={(event) => update('isDefault', event.target.checked)}
          className="size-5 rounded-ui border border-ink/60 accent-brand-teal"
        />
        Adresse par défaut
      </label>

      {message && (
        <p role="alert" className="text-sm font-medium text-brand-orange-dark">
          {message}
        </p>
      )}

      <div className="flex flex-col gap-2 sm:flex-row">
        <button
          type="submit"
          disabled={submitting}
          className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-ui bg-brand-navy px-4 py-2 text-base font-semibold text-white transition-[transform,opacity] active:scale-[0.98] disabled:pointer-events-none disabled:opacity-60"
        >
          {submitting && (
            <span
              aria-hidden="true"
              className="size-4 animate-spin rounded-full border-2 border-current border-r-transparent"
            />
          )}
          {submitting ? 'Enregistrement…' : submitLabel}
        </button>
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex min-h-12 items-center justify-center rounded-ui border border-brand-navy px-4 text-base font-semibold text-brand-navy hover:opacity-80 focus-visible:ring-2 focus-visible:ring-brand-teal"
          >
            Annuler
          </button>
        )}
      </div>
    </form>
  );
}
