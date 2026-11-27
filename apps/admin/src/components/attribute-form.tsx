'use client';

import { Button } from '@la-sirene/ui/button';
import { Input } from '@la-sirene/ui/input';
import { Switch } from '@la-sirene/ui/switch';
import { useState, type FormEvent } from 'react';
import { ApiError } from '../lib/api';
import {
  attributesApi,
  TYPE_NAMES,
  UNITS,
  type Attribute,
  type AttributeInput,
  type AttributeLevel,
  type AttributeType,
} from '../lib/attributes';
import { errorMessage } from '../lib/error-message';
import { Alert } from './alert';
import { CONTROL, Field, type Errors } from './field';
import { OptionEditor, type DraftOption } from './option-editor';

const LEVEL_HINTS: Record<AttributeLevel, string> = {
  PRODUCT: 'Sur le produit : la même valeur pour toutes les variantes.',
  VARIANT: 'Sur la variante : la valeur change d’un modèle à l’autre.',
};

const french = (value: number | null) =>
  value === null ? '' : String(value).replace('.', ',');

function Toggle({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <div className="flex items-center gap-2">
      <Switch checked={checked} onCheckedChange={onChange} aria-label={label} />
      <span>{label}</span>
    </div>
  );
}

export function AttributeForm({
  categoryId,
  attribute,
  onSaved,
}: {
  categoryId: string;
  attribute: Attribute | null;
  onSaved: () => void;
}) {
  const [label, setLabel] = useState(attribute?.label ?? '');
  const [type, setType] = useState<AttributeType>(attribute?.type ?? 'TEXT');
  const [level, setLevel] = useState<AttributeLevel>(
    attribute?.level ?? 'PRODUCT',
  );
  const [unit, setUnit] = useState(attribute?.unit ?? '');
  const [min, setMin] = useState(french(attribute?.min ?? null));
  const [max, setMax] = useState(french(attribute?.max ?? null));
  const [decimals, setDecimals] = useState(attribute?.decimals ?? 0);
  const [options, setOptions] = useState<DraftOption[]>(
    attribute?.options ?? [],
  );
  const [filterable, setFilterable] = useState(attribute?.filterable ?? false);
  const [required, setRequired] = useState(attribute?.required ?? false);
  const [errors, setErrors] = useState<Errors>({});
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const number = type === 'NUMBER';
  const choices = type === 'SELECT' || type === 'MULTISELECT';

  async function submit(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    setErrors({});
    setError(null);
    const input: AttributeInput = {
      label,
      type,
      level,
      unit: number ? unit.trim() || null : null,
      min: number ? min.trim() || null : null,
      max: number ? max.trim() || null : null,
      decimals: number ? decimals : 0,
      options: choices ? options : [],
      filterable,
      required,
    };
    try {
      await (attribute
        ? attributesApi.update(categoryId, attribute.id, input)
        : attributesApi.create(categoryId, input));
      onSaved();
    } catch (cause) {
      const api = cause instanceof ApiError ? cause : null;
      setErrors(api?.errors ?? {});
      // Les refus 409 (caractéristique utilisée) sont rédigés par l'API.
      if (!api?.errors) {
        setError(api?.kind === 'invalid' ? api.message : errorMessage(cause));
      }
      setPending(false);
    }
  }

  return (
    <form method="post" noValidate onSubmit={submit} className="space-y-2">
      <Field name="label" label="Libellé" errors={errors}>
        {(props) => (
          <Input
            {...props}
            value={label}
            maxLength={60}
            onChange={(event) => setLabel(event.target.value)}
          />
        )}
      </Field>
      <Field name="type" label="Type" errors={errors}>
        {(props) => (
          <select
            {...props}
            className={CONTROL}
            value={type}
            onChange={(event) => setType(event.target.value as AttributeType)}
          >
            {Object.entries(TYPE_NAMES).map(([value, text]) => (
              <option key={value} value={value}>
                {text}
              </option>
            ))}
          </select>
        )}
      </Field>
      <Field
        name="level"
        label="Se saisit"
        errors={errors}
        hint={LEVEL_HINTS[level]}
      >
        {(props) => (
          <select
            {...props}
            className={CONTROL}
            value={level}
            onChange={(event) => setLevel(event.target.value as AttributeLevel)}
          >
            <option value="PRODUCT">Sur le produit</option>
            <option value="VARIANT">Sur chaque variante</option>
          </select>
        )}
      </Field>

      {number && (
        <>
          <Field name="unit" label="Unité (facultative)" errors={errors}>
            {(props) => (
              <>
                <Input
                  {...props}
                  value={unit}
                  maxLength={10}
                  list="units"
                  autoCapitalize="none"
                  onChange={(event) => setUnit(event.target.value)}
                />
                <datalist id="units">
                  {UNITS.map((value) => (
                    <option key={value} value={value} />
                  ))}
                </datalist>
              </>
            )}
          </Field>
          <div className="grid grid-cols-2 gap-2">
            <Field name="min" label="Minimum" errors={errors}>
              {(props) => (
                <Input
                  {...props}
                  value={min}
                  inputMode="decimal"
                  onChange={(event) => setMin(event.target.value)}
                />
              )}
            </Field>
            <Field name="max" label="Maximum" errors={errors}>
              {(props) => (
                <Input
                  {...props}
                  value={max}
                  inputMode="decimal"
                  onChange={(event) => setMax(event.target.value)}
                />
              )}
            </Field>
          </div>
          <Field name="decimals" label="Décimales" errors={errors}>
            {(props) => (
              <select
                {...props}
                className={CONTROL}
                value={decimals}
                onChange={(event) => setDecimals(Number(event.target.value))}
              >
                {[0, 1, 2, 3].map((value) => (
                  <option key={value} value={value}>
                    {value}
                  </option>
                ))}
              </select>
            )}
          </Field>
        </>
      )}

      {choices && (
        <OptionEditor options={options} onChange={setOptions} errors={errors} />
      )}

      <Toggle label="Filtrable" checked={filterable} onChange={setFilterable} />
      <Toggle label="Obligatoire" checked={required} onChange={setRequired} />
      {error && <Alert>{error}</Alert>}
      <Button type="submit" size="lg" fullWidth loading={pending}>
        Enregistrer
      </Button>
    </form>
  );
}
