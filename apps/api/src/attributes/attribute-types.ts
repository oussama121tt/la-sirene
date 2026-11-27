// Définitions et valeurs des caractéristiques.
//
// Valeurs stockées dans Product.attributes et ProductVariant.attributes :
// { "<clé>": valeur }, avec selon le type
//   NUMBER : nombre ; TEXT : texte ; BOOLEAN : true ou false ;
//   SELECT : id d'option ; MULTISELECT : liste d'ids d'options.
import { slugify } from '../categories/slugify.js';
import type {
  AttributeLevel,
  AttributeType,
} from '../generated/prisma/client.js';

export interface AttributeOption {
  /** Stable : renommer une option ne touche pas les valeurs. */
  id: string;
  label: string;
}

export interface Definition {
  key: string;
  label: string;
  type: AttributeType;
  level: AttributeLevel;
  unit: string | null;
  required: boolean;
  min: number | null;
  max: number | null;
  decimals: number;
  options: AttributeOption[];
}

export type AttributeValue = number | string | boolean | string[];

/** « Nombre d'éléments » → « nombre_d_elements ». */
export function toKey(label: string): string {
  return slugify(label).replaceAll('-', '_');
}

export function uniqueKey(label: string, taken: Set<string>): string {
  const base = toKey(label);
  let key = base;
  for (let n = 2; taken.has(key); n++) {
    key = `${base}_${n}`;
  }
  return key;
}
