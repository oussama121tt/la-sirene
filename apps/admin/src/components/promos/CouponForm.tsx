'use client';

import { Button } from '@la-sirene/ui/button';
import { Input } from '@la-sirene/ui/input';
import { CONTROL, Field, type Errors } from '../field';
import { Alert } from '../alert';
import { type Coupon, type CouponKind } from '../../lib/promos/discount';
import { useState, type FormEvent } from 'react';

/** Format attendu par <input type="datetime-local"> : minutes locales. */
function localDateTime(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export interface CouponFormValues {
  code: string;
  kind: CouponKind;
  value: string;
  minSubtotal: string;
  startsAt: string;
  endsAt: string;
  usageLimit: string;
}

export interface CouponFormProps {
  initial?: Coupon | null;
  onSave: (
    values: CouponFormValues,
  ) => Promise<{ ok: true } | { ok: false; message: string }>;
}

/** Création ou modification d’un code promo : pourcentage ou montant fixe. */
export function CouponForm({ initial, onSave }: CouponFormProps) {
  const [code, setCode] = useState(initial?.code ?? '');
  const [kind, setKind] = useState<CouponKind>(initial?.kind ?? 'PERCENT');
  const [value, setValue] = useState(initial?.value ?? '');
  const [minSubtotal, setMinSubtotal] = useState(initial?.minSubtotal ?? '');
  const [startsAt, setStartsAt] = useState(
    initial?.startsAt
      ? localDateTime(new Date(initial.startsAt))
      : localDateTime(new Date()),
  );
  const [endsAt, setEndsAt] = useState(
    initial?.endsAt
      ? localDateTime(new Date(initial.endsAt))
      : localDateTime(new Date(Date.now() + 30 * 86_400_000)),
  );
  const [usageLimit, setUsageLimit] = useState(
    initial?.usageLimit ? String(initial.usageLimit) : '',
  );
  const [errors, setErrors] = useState<Errors>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextErrors: Errors = {};
    const trimmedCode = code.trim().toUpperCase();
    const trimmedValue = value.trim();

    if (trimmedCode === '') {
      nextErrors.code = 'Le code est requis.';
    }
    if (kind === 'PERCENT') {
      const percent = Number(trimmedValue);
      if (
        trimmedValue === '' ||
        !Number.isFinite(percent) ||
        percent < 1 ||
        percent > 100
      ) {
        nextErrors.value = 'Le pourcentage doit être compris entre 1 et 100.';
      }
    } else if (trimmedValue === '') {
      nextErrors.value = 'Le montant est requis.';
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      return;
    }

    setBusy(true);
    setError(null);
    const result = await onSave({
      code: trimmedCode,
      kind,
      value: trimmedValue,
      minSubtotal: minSubtotal.trim(),
      startsAt,
      endsAt,
      usageLimit: usageLimit.trim(),
    });
    setBusy(false);
    if (!result.ok) {
      setError(result.message);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-2" noValidate>
      {error && <Alert>{error}</Alert>}

      <Field name="code" label="Code" errors={errors}>
        {(props) => (
          <Input
            {...props}
            value={code}
            maxLength={12}
            placeholder="SAINT15"
            onChange={(event) => setCode(event.target.value)}
          />
        )}
      </Field>
      <div className="grid gap-2 sm:grid-cols-2">
        <Field name="kind" label="Type de remise" errors={errors}>
          {(props) => (
            <select
              {...props}
              className={CONTROL}
              value={kind}
              onChange={(event) => setKind(event.target.value as CouponKind)}
            >
              <option value="PERCENT">Pourcentage</option>
              <option value="AMOUNT">Montant</option>
            </select>
          )}
        </Field>

        <Field name="value" label="Valeur" errors={errors}>
          {(props) => (
            <Input
              {...props}
              value={value}
              maxLength={10}
              inputMode="decimal"
              placeholder={kind === 'PERCENT' ? '15' : '50.000'}
              onChange={(event) => setValue(event.target.value)}
            />
          )}
        </Field>
      </div>

      <Field name="minSubtotal" label="Minimum de sous-total" errors={errors}>
        {(props) => (
          <Input
            {...props}
            value={minSubtotal}
            maxLength={10}
            inputMode="decimal"
            placeholder="Aucun"
            onChange={(event) => setMinSubtotal(event.target.value)}
          />
        )}
      </Field>

      <div className="grid gap-2 sm:grid-cols-2">
        <Field name="startsAt" label="Début" errors={errors}>
          {(props) => (
            <input
              {...props}
              type="datetime-local"
              value={startsAt}
              onChange={(event) => setStartsAt(event.target.value)}
              className={CONTROL}
            />
          )}
        </Field>
        <Field name="endsAt" label="Fin" errors={errors}>
          {(props) => (
            <input
              {...props}
              type="datetime-local"
              value={endsAt}
              onChange={(event) => setEndsAt(event.target.value)}
              className={CONTROL}
            />
          )}
        </Field>
      </div>

      <Field name="usageLimit" label="Utilisations maximales" errors={errors}>
        {(props) => (
          <Input
            {...props}
            value={usageLimit}
            maxLength={4}
            inputMode="numeric"
            placeholder="100"
            onChange={(event) => setUsageLimit(event.target.value)}
          />
        )}
      </Field>

      <Button type="submit" fullWidth loading={busy}>
        Enregistrer le code
      </Button>
    </form>
  );
}
