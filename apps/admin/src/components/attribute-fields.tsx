'use client';

// Saisie des valeurs d'un produit ou d'une variante. Servira dans le
// formulaire produit. L'API reste seule juge des valeurs.
import { Input } from '@la-sirene/ui/input';
import { Switch } from '@la-sirene/ui/switch';
import { useId } from 'react';
import type { AttributeDefinition } from '../lib/attributes';
import { formatNumber } from '../lib/product-form';
import { CONTROL, Field, type Errors } from './field';

/** Les nombres restent du texte (« 4,20 ») : l'API les interprète. */
export type AttributeValues = Record<string, string | boolean | string[]>;

export function AttributeFields({
  definitions,
  values,
  onChange,
  errors = {},
  idPrefix,
}: {
  definitions: AttributeDefinition[];
  values: AttributeValues;
  onChange: (values: AttributeValues) => void;
  errors?: Errors;
  /** « attr-product » : le champ devient « attr-product-<clé> ». */
  idPrefix?: string;
}) {
  // Plusieurs jeux de champs (variantes) peuvent coexister sur une page.
  const generated = useId();
  const prefix = idPrefix ?? generated;
  const set = (key: string, value: string | boolean | string[]) =>
    onChange({ ...values, [key]: value });

  return (
    <div className="space-y-2">
      {definitions.map((definition) => {
        const { key, type, unit, options, required } = definition;
        const id = `${prefix}-${key}`;
        const label = required ? `${definition.label} *` : definition.label;
        const text = typeof values[key] === 'string' ? values[key] : '';
        const error = errors[key];

        if (type === 'BOOLEAN') {
          const checked = values[key] === true;
          return (
            <div key={key} className="space-y-1">
              <div className="flex items-center gap-2">
                <Switch
                  id={id}
                  checked={checked}
                  onCheckedChange={(value) => set(key, value)}
                  aria-label={definition.label}
                  aria-describedby={error ? `${id}-info` : undefined}
                />
                <span>
                  {label} : {checked ? 'oui' : 'non'}
                </span>
              </div>
              {error && (
                <p id={`${id}-info`} className="text-sm text-brand-orange-dark">
                  {error}
                </p>
              )}
            </div>
          );
        }

        if (type === 'MULTISELECT') {
          const selected = Array.isArray(values[key]) ? values[key] : [];
          return (
            <fieldset
              key={key}
              id={id}
              tabIndex={-1}
              aria-describedby={error ? `${id}-info` : undefined}
              className="min-w-0 space-y-1"
            >
              <legend className="font-semibold">{label}</legend>
              {options.map((option) => (
                <label
                  key={option.id}
                  className="flex min-h-11 items-center gap-3"
                >
                  <input
                    type="checkbox"
                    className="size-6 shrink-0 accent-brand-navy"
                    checked={selected.includes(option.id)}
                    onChange={(event) =>
                      set(
                        key,
                        event.target.checked
                          ? [...selected, option.id]
                          : selected.filter((entry) => entry !== option.id),
                      )
                    }
                  />
                  {option.label}
                </label>
              ))}
              {error && (
                <p id={`${id}-info`} className="text-sm text-brand-orange-dark">
                  {error}
                </p>
              )}
            </fieldset>
          );
        }

        return (
          <Field key={key} id={id} name={key} label={label} errors={errors}>
            {(props) =>
              type === 'SELECT' ? (
                <select
                  {...props}
                  className={CONTROL}
                  value={text as string}
                  required={required}
                  onChange={(event) => set(key, event.target.value)}
                >
                  <option value="">—</option>
                  {options.map((option) => (
                    <option key={option.id} value={option.id}>
                      {option.label}
                    </option>
                  ))}
                </select>
              ) : (
                <div className="flex items-center gap-2">
                  <Input
                    {...props}
                    value={text as string}
                    required={required}
                    // Texte, et non « number » : la virgule reste saisissable.
                    inputMode={
                      type === 'NUMBER'
                        ? definition.decimals > 0
                          ? 'decimal'
                          : 'numeric'
                        : undefined
                    }
                    maxLength={type === 'NUMBER' ? 14 : 200}
                    onChange={(event) => set(key, event.target.value)}
                    // Après la saisie : les décimales de la caractéristique.
                    onBlur={(event) => {
                      if (type !== 'NUMBER') {
                        return;
                      }
                      const formatted = formatNumber(
                        event.target.value,
                        definition.decimals,
                      );
                      if (formatted !== event.target.value) {
                        set(key, formatted);
                      }
                    }}
                  />
                  {unit && <span className="shrink-0">{unit}</span>}
                </div>
              )
            }
          </Field>
        );
      })}
    </div>
  );
}
