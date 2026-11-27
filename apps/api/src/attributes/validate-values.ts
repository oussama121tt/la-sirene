// Contrôle des valeurs d'un produit ou d'une variante. Fonction pure, partagée
// avec l'API produit.
import type { AttributeLevel } from '../generated/prisma/client.js';
import type { AttributeValue, Definition } from './attribute-types.js';

export const TEXT_MAX_LENGTH = 200;

export interface ValidationResult {
  /** Valeurs prêtes à être enregistrées. */
  values: Record<string, AttributeValue>;
  /** Un message par champ en défaut, indexé par la clé. */
  errors: Record<string, string>;
}

class Refused extends Error {}

const empty = (value: unknown) =>
  value === undefined ||
  value === null ||
  (typeof value === 'string' && value.trim() === '') ||
  (Array.isArray(value) && value.length === 0);

const french = (value: number) => String(value).replace('.', ',');

/** Accepte « 4,20 » comme « 4.20 ». */
function toNumber(value: unknown, definition: Definition): number {
  const text =
    typeof value === 'number' && Number.isFinite(value)
      ? String(value)
      : typeof value === 'string'
        ? value.trim().replace(',', '.')
        : '';
  if (!/^-?\d{1,9}(\.\d+)?$/.test(text)) {
    throw new Refused('Saisissez un nombre.');
  }
  // Les zéros de fin ne comptent pas : « 4,20 » a une décimale utile.
  const decimals = (text.split('.')[1] ?? '').replace(/0+$/, '').length;
  if (decimals > definition.decimals) {
    throw new Refused(
      definition.decimals === 0
        ? 'Saisissez un nombre entier.'
        : `${definition.decimals} décimale(s) au maximum.`,
    );
  }
  const number = Number(text);
  if (definition.min !== null && number < definition.min) {
    throw new Refused(`Au moins ${french(definition.min)}.`);
  }
  if (definition.max !== null && number > definition.max) {
    throw new Refused(`Au plus ${french(definition.max)}.`);
  }
  return number;
}

function check(value: unknown, definition: Definition): AttributeValue {
  const known = (id: unknown) =>
    definition.options.some((option) => option.id === id);

  switch (definition.type) {
    case 'NUMBER':
      return toNumber(value, definition);
    case 'BOOLEAN':
      if (typeof value !== 'boolean') {
        throw new Refused('Répondez par oui ou non.');
      }
      return value;
    case 'TEXT': {
      if (typeof value !== 'string') {
        throw new Refused('Saisissez un texte.');
      }
      // Sans caractère de contrôle : PostgreSQL refuse le caractère nul.
      // oxlint-disable-next-line no-control-regex
      const text = value.replace(/[\u0000-\u001F\u007F]+/g, ' ').trim();
      if (text.length > TEXT_MAX_LENGTH) {
        throw new Refused(`${TEXT_MAX_LENGTH} caractères au maximum.`);
      }
      return text;
    }
    case 'SELECT':
      if (!known(value)) {
        throw new Refused('Option inconnue.');
      }
      return value as string;
    case 'MULTISELECT':
      if (!Array.isArray(value) || !value.every(known)) {
        throw new Refused('Option inconnue.');
      }
      return [...new Set(value as string[])];
  }
}

export function validateAttributeValues(
  definitions: Definition[],
  level: AttributeLevel,
  input: Record<string, unknown>,
  /** Faux pour un brouillon : les champs obligatoires peuvent manquer. */
  { complete = true }: { complete?: boolean } = {},
): ValidationResult {
  const values: ValidationResult['values'] = {};
  // Sans prototype : une clé « __proto__ » reste une clé ordinaire.
  const errors: Record<string, string> = Object.create(null);
  const byKey = new Map(definitions.map((entry) => [entry.key, entry]));

  for (const [key, value] of Object.entries(input)) {
    const definition = byKey.get(key);
    if (!definition) {
      errors[key] = 'Caractéristique inconnue.';
    } else if (definition.level !== level && !empty(value)) {
      errors[key] =
        definition.level === 'VARIANT'
          ? 'Cette caractéristique se saisit sur chaque variante.'
          : 'Cette caractéristique se saisit sur le produit.';
    }
  }

  for (const definition of definitions) {
    if (definition.level !== level) {
      continue;
    }
    const value = Object.hasOwn(input, definition.key)
      ? input[definition.key]
      : undefined;
    if (empty(value)) {
      if (definition.required && complete) {
        errors[definition.key] = 'Champ obligatoire.';
      }
      continue;
    }
    try {
      values[definition.key] = check(value, definition);
    } catch (error) {
      if (!(error instanceof Refused)) {
        throw error;
      }
      errors[definition.key] = error.message;
    }
  }
  return { values, errors: { ...errors } };
}
