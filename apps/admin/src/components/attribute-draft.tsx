'use client';

// Les champs d'une caractéristique, sans enregistrement : l'écran des
// caractéristiques et la création d'une famille s'en servent.
import { Input } from '@la-sirene/ui/input';
import { Switch } from '@la-sirene/ui/switch';
import {
  TYPE_NAMES,
  UNITS,
  type Attribute,
  type AttributeInput,
  type AttributeLevel,
  type AttributeType,
} from '../lib/attributes';
import { CONTROL, Field, type Errors } from './field';
import { OptionEditor, type DraftOption } from './option-editor';

export interface AttributeDraft {
  label: string;
  type: AttributeType;
  level: AttributeLevel;
  unit: string;
  min: string;
  max: string;
  decimals: number;
  options: DraftOption[];
  filterable: boolean;
  required: boolean;
}

const LEVEL_HINTS: Record<AttributeLevel, string> = {
  PRODUCT: 'Sur le produit : la même valeur pour toutes les variantes.',
  VARIANT: 'Sur la variante : la valeur change d’un modèle à l’autre.',
};

const french = (value: number | null) =>
  value === null ? '' : String(value).replace('.', ',');

export const emptyDraft = (): AttributeDraft => ({
  label: '',
  type: 'TEXT',
  level: 'PRODUCT',
  unit: '',
  min: '',
  max: '',
  decimals: 0,
  options: [],
  filterable: false,
  required: false,
});

export function draftOf(attribute: Attribute | null): AttributeDraft {
  return attribute
    ? {
        label: attribute.label,
        type: attribute.type,
        level: attribute.level,
        unit: attribute.unit ?? '',
        min: french(attribute.min),
        max: french(attribute.max),
        decimals: attribute.decimals,
        options: attribute.options,
        filterable: attribute.filterable,
        required: attribute.required,
      }
    : emptyDraft();
}

/** Ce que l'API attend : les réglages d'un autre type sont laissés de côté. */
export function draftInput(draft: AttributeDraft): AttributeInput {
  const number = draft.type === 'NUMBER';
  const choices = draft.type === 'SELECT' || draft.type === 'MULTISELECT';
  return {
    label: draft.label,
    type: draft.type,
    level: draft.level,
    unit: number ? draft.unit.trim() || null : null,
    min: number ? draft.min.trim() || null : null,
    max: number ? draft.max.trim() || null : null,
    decimals: number ? draft.decimals : 0,
    options: choices ? draft.options : [],
    filterable: draft.filterable,
    required: draft.required,
  };
}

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

export function AttributeDraftFields({
  draft,
  onChange,
  errors,
  idPrefix = 'field',
}: {
  draft: AttributeDraft;
  onChange: (draft: AttributeDraft) => void;
  errors: Errors;
  /** Plusieurs caractéristiques sur une page : un préfixe par jeu de champs. */
  idPrefix?: string;
}) {
  const set = (patch: Partial<AttributeDraft>) =>
    onChange({ ...draft, ...patch });
  const id = (name: string) => `${idPrefix}-${name}`;
  const number = draft.type === 'NUMBER';
  const choices = draft.type === 'SELECT' || draft.type === 'MULTISELECT';

  return (
    <div className="space-y-2">
      <Field id={id('label')} name="label" label="Libellé" errors={errors}>
        {(props) => (
          <Input
            {...props}
            value={draft.label}
            maxLength={60}
            onChange={(event) => set({ label: event.target.value })}
          />
        )}
      </Field>
      <Field id={id('type')} name="type" label="Type" errors={errors}>
        {(props) => (
          <select
            {...props}
            className={CONTROL}
            value={draft.type}
            onChange={(event) =>
              set({ type: event.target.value as AttributeType })
            }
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
        id={id('level')}
        name="level"
        label="Se saisit"
        errors={errors}
        hint={LEVEL_HINTS[draft.level]}
      >
        {(props) => (
          <select
            {...props}
            className={CONTROL}
            value={draft.level}
            onChange={(event) =>
              set({ level: event.target.value as AttributeLevel })
            }
          >
            <option value="PRODUCT">Sur le produit</option>
            <option value="VARIANT">Sur chaque variante</option>
          </select>
        )}
      </Field>

      {number && (
        <>
          <Field
            id={id('unit')}
            name="unit"
            label="Unité (facultative)"
            errors={errors}
          >
            {(props) => (
              <>
                <Input
                  {...props}
                  value={draft.unit}
                  maxLength={10}
                  list={id('units')}
                  autoCapitalize="none"
                  onChange={(event) => set({ unit: event.target.value })}
                />
                <datalist id={id('units')}>
                  {UNITS.map((value) => (
                    <option key={value} value={value} />
                  ))}
                </datalist>
              </>
            )}
          </Field>
          <div className="grid grid-cols-2 gap-2">
            <Field id={id('min')} name="min" label="Minimum" errors={errors}>
              {(props) => (
                <Input
                  {...props}
                  value={draft.min}
                  inputMode="decimal"
                  onChange={(event) => set({ min: event.target.value })}
                />
              )}
            </Field>
            <Field id={id('max')} name="max" label="Maximum" errors={errors}>
              {(props) => (
                <Input
                  {...props}
                  value={draft.max}
                  inputMode="decimal"
                  onChange={(event) => set({ max: event.target.value })}
                />
              )}
            </Field>
          </div>
          <Field
            id={id('decimals')}
            name="decimals"
            label="Décimales"
            errors={errors}
          >
            {(props) => (
              <select
                {...props}
                className={CONTROL}
                value={draft.decimals}
                onChange={(event) =>
                  set({ decimals: Number(event.target.value) })
                }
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
        <OptionEditor
          options={draft.options}
          onChange={(options) => set({ options })}
          errors={errors}
        />
      )}

      <Toggle
        label="Filtrable"
        checked={draft.filterable}
        onChange={(filterable) => set({ filterable })}
      />
      <Toggle
        label="Obligatoire"
        checked={draft.required}
        onChange={(required) => set({ required })}
      />
    </div>
  );
}
