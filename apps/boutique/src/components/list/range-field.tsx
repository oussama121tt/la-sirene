'use client';

import { Input } from '@la-sirene/ui/input';
import { useEffect, useId, useState } from 'react';
import {
  compareDecimals,
  frenchNumber,
  normalizeNumber,
} from '../../lib/list-query';

export interface RangeValue {
  min: string | null;
  max: string | null;
}

const DEBOUNCE_MS = 500;
const NOT_A_NUMBER = 'Saisissez un nombre, par exemple 2,5.';
const ORDER = 'Le maximum doit être supérieur ou égal au minimum.';

const show = (value: string | null) =>
  value === null ? '' : frenchNumber(value);

/** Lit un champ : vide = pas de borne, sinon un nombre ou une erreur. */
function read(text: string): { value: string | null; error: string | null } {
  if (!text.trim()) {
    return { value: null, error: null };
  }
  const value = normalizeNumber(text);
  return value === null
    ? { value: null, error: NOT_A_NUMBER }
    : { value, error: null };
}

/**
 * « Minimum » et « Maximum » : clavier décimal, virgule acceptée, unité
 * affichée, bornes réelles en indication. Appliqué quand la saisie est valide
 * (après une courte pause, en quittant le champ ou avec Entrée).
 */
export function RangeField({
  legend,
  unit,
  value,
  bounds,
  onCommit,
}: {
  legend: string;
  unit: string | null;
  value: RangeValue;
  /** Étendue réelle des produits, en indication. */
  bounds: RangeValue;
  onCommit: (value: RangeValue) => void;
}) {
  const id = useId();
  const [min, setMin] = useState(show(value.min));
  const [max, setMax] = useState(show(value.max));

  // Un changement venu d'ailleurs (« Effacer ») remplace la saisie.
  // Sauf si la saisie en cours désigne déjà cette valeur (« 2,5 » = « 2.5 »),
  // ou si la borne vient du catalogue (champ laissé vide par l'utilisateur).
  const sync = (text: string, next: string | null, bound: string | null) =>
    read(text).value === next ||
    (!text.trim() && next !== null && next === bound)
      ? text
      : show(next);
  useEffect(() => {
    setMin((text) => sync(text, value.min, bounds.min));
    setMax((text) => sync(text, value.max, bounds.max));
  }, [value.min, value.max]);

  const low = read(min);
  const high = read(max);
  const order =
    low.value !== null &&
    high.value !== null &&
    compareDecimals(low.value, high.value) > 0
      ? ORDER
      : null;
  const errors = { min: low.error, max: high.error ?? order };
  const valid = !errors.min && !errors.max;
  const changed = low.value !== value.min || high.value !== value.max;

  const commit = () => {
    if (valid && changed) {
      onCommit({ min: low.value, max: high.value });
    }
  };

  useEffect(() => {
    if (!valid || !changed) {
      return;
    }
    const timer = setTimeout(
      () => onCommit({ min: low.value, max: high.value }),
      DEBOUNCE_MS,
    );
    return () => clearTimeout(timer);
    // onCommit change à chaque rendu du parent : seule la saisie compte.
  }, [low.value, high.value, valid, changed]);

  const hint =
    bounds.min !== null && bounds.max !== null
      ? `De ${frenchNumber(bounds.min)} à ${frenchNumber(bounds.max)}${unit ? ` ${unit}` : ''}`
      : null;

  const field = (
    name: 'min' | 'max',
    label: string,
    text: string,
    set: (text: string) => void,
  ) => (
    <div className="min-w-0 flex-1">
      <label htmlFor={`${id}-${name}`} className="text-sm text-stock-order">
        {label}
      </label>
      <div className="relative">
        <Input
          id={`${id}-${name}`}
          inputMode="decimal"
          autoComplete="off"
          value={text}
          placeholder={show(bounds[name])}
          aria-invalid={errors[name] ? true : undefined}
          aria-describedby={
            [
              errors[name] ? `${id}-${name}-error` : null,
              hint ? `${id}-hint` : null,
            ]
              .filter(Boolean)
              .join(' ') || undefined
          }
          onChange={(event) => set(event.target.value)}
          onBlur={commit}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault();
              commit();
            }
          }}
          className={unit ? 'pr-11' : undefined}
        />
        {unit && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-stock-order"
          >
            {unit}
          </span>
        )}
      </div>
      {errors[name] && (
        <p
          id={`${id}-${name}-error`}
          role="alert"
          className="mt-1 text-sm text-brand-orange-dark"
        >
          {errors[name]}
        </p>
      )}
    </div>
  );

  return (
    <fieldset className="min-w-0">
      <legend className="sr-only">{legend}</legend>
      <div className="flex gap-3">
        {field('min', 'Minimum', min, setMin)}
        {field('max', 'Maximum', max, setMax)}
      </div>
      {hint && (
        <p id={`${id}-hint`} className="mt-1 text-sm text-stock-order">
          {hint}
        </p>
      )}
    </fieldset>
  );
}
