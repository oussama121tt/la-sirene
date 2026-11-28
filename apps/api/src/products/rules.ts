// Règles métier des produits : fonctions pures, partagées avec le seed.
import { slugify } from '../categories/slugify.js';
import type {
  Availability,
  ProductStatus,
} from '../generated/prisma/client.js';
import type {
  AttributeValue,
  Definition,
} from '../attributes/attribute-types.js';
import { validateAttributeValues } from '../attributes/validate-values.js';

export const SKU_PATTERN = /^[A-Z0-9]+(-[A-Z0-9]+)*$/;
export const SKU_MAX_LENGTH = 40;
/** Réservé aux produits de démonstration (voir db:demo-reset). */
export const DEMO_SKU_PREFIX = 'DEMO-';

type Values = Record<string, unknown>;

/** Sans accents, majuscules ni ponctuation : « Pêche » → « peche ». */
export function normalizeSearch(value: string): string {
  return value
    .toLowerCase()
    .replaceAll('œ', 'oe')
    .replaceAll('æ', 'ae')
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function searchText(
  name: string,
  variants: { sku: string; ean?: string | null }[],
): string {
  return normalizeSearch(
    [name, ...variants.flatMap(({ sku, ean }) => [sku, ean ?? ''])].join(' '),
  );
}

/** Clé de contrôle d'un EAN-8 ou EAN-13. */
export function isValidEan(value: string): boolean {
  if (!/^(\d{8}|\d{13})$/.test(value)) {
    return false;
  }
  const digits = Array.from(value, Number);
  const check = digits.pop()!;
  // De droite à gauche : poids 3, 1, 3, 1…
  const sum = digits
    .reverse()
    .reduce((total, digit, i) => total + digit * (i % 2 ? 1 : 3), 0);
  return (10 - (sum % 10)) % 10 === check;
}

/**
 * Début d'un SKU proposé : trois lettres de la famille et le numéro du
 * produit, ex. « CAN-0042 ». Jamais dans l'espace réservé « DEMO- ».
 */
export function skuBase(family: string, productNumber: number): string {
  const letters = slugify(family).replace(/[^a-z]/g, '');
  const prefix = letters.slice(0, 3).toUpperCase().padEnd(3, 'X');
  return `${prefix}-${String(productNumber).padStart(4, '0')}`;
}

export type AvailabilityStatus = 'IN_STOCK' | Availability;

/** Avec du stock, toujours « en stock » ; sinon ce qu'a choisi l'admin. */
export function availabilityStatus(
  stock: number,
  availability: Availability,
): AvailabilityStatus {
  return stock > 0 ? 'IN_STOCK' : availability;
}

export type StockStatus = 'OK' | 'LOW' | 'OUT';

/**
 * Badge de la liste, aligné sur ses filtres : une variante active à 0 donne
 * « rupture », une variante active au seuil ou en dessous « stock bas ».
 */
export function stockStatus(
  variants: {
    stock: number;
    lowStockThreshold: number;
    isActive: boolean;
  }[],
): StockStatus {
  const active = variants.filter((variant) => variant.isActive);
  if (!active.length || active.some((variant) => variant.stock === 0)) {
    return 'OUT';
  }
  return active.some((v) => v.stock <= v.lowStockThreshold) ? 'LOW' : 'OK';
}

/** Un brouillon sans prix n'a pas encore de stock à annoncer : pas de badge. */
export function variantStockStatus(
  productStatus: ProductStatus,
  hasPrice: boolean,
  variant: { stock: number; lowStockThreshold: number },
): StockStatus | null {
  if (productStatus === 'DRAFT' && !hasPrice) {
    return null;
  }
  if (variant.stock === 0) {
    return 'OUT';
  }
  return variant.stock <= variant.lowStockThreshold ? 'LOW' : 'OK';
}

/** Le premier « BASE-n » libre. `taken` est complété. */
export function nextSku(base: string, taken: Set<string>): string {
  let n = 1;
  while (taken.has(`${base}-${n}`)) {
    n++;
  }
  taken.add(`${base}-${n}`);
  return `${base}-${n}`;
}

/** Une valeur telle qu'on la lit : « 4,20 m », « Carbone ». */
export function display(value: AttributeValue, definition: Definition): string {
  const option = (id: unknown) =>
    definition.options.find((entry) => entry.id === id)?.label ?? '';
  switch (definition.type) {
    case 'NUMBER': {
      const text = Number(value).toFixed(definition.decimals).replace('.', ',');
      return definition.unit ? `${text} ${definition.unit}` : text;
    }
    case 'BOOLEAN':
      return `${definition.label} : ${value ? 'oui' : 'non'}`;
    case 'SELECT':
      return option(value);
    case 'MULTISELECT':
      return (value as string[]).map(option).join(', ');
    case 'TEXT':
      return String(value);
  }
}

/** « 4,20 m · 200 g », dans l'ordre des définitions. */
export function variantLabel(
  definitions: Definition[],
  values: Values,
): string {
  return definitions
    .filter((definition) => definition.level === 'VARIANT')
    .filter((definition) => Object.hasOwn(values, definition.key))
    .map((definition) =>
      display(values[definition.key] as AttributeValue, definition),
    )
    .filter(Boolean)
    .join(' · ');
}

/** Deux variantes de même signature ont les mêmes caractéristiques. */
export function variantSignature(values: Values): string {
  const normalize = (value: unknown) =>
    Array.isArray(value)
      ? [...(value as string[])].sort()
      : typeof value === 'string'
        ? value.trim().toLowerCase()
        : value;
  return JSON.stringify(
    Object.keys(values)
      .sort()
      .map((key) => [key, normalize(values[key])]),
  );
}

export interface Missing {
  /** Stable d'une modification à l'autre : sert à comparer avant et après. */
  code: string;
  message: string;
}

export interface PublishableProduct {
  photoCount: number;
  attributes: Values;
  variants: {
    id: string;
    sku: string;
    hasPrice: boolean;
    isActive: boolean;
    attributes: Values;
  }[];
}

/** Ce qui empêche un produit d'être publié. */
export function missingForActive(
  definitions: Definition[],
  product: PublishableProduct,
): Missing[] {
  const missing: Missing[] = [];
  if (product.photoCount === 0) {
    missing.push({ code: 'photo', message: 'Ajoutez au moins une photo.' });
  }
  const active = product.variants.filter((variant) => variant.isActive);
  // Sans déclinaison, on ne parle ni de « variante » ni de SKU.
  const single = product.variants.length === 1;
  if (!active.length || (!single && !active.some((v) => v.hasPrice))) {
    missing.push({
      code: 'variant',
      message: single
        ? 'Ce produit est désactivé à la vente : réactivez-le.'
        : 'Ajoutez au moins une variante active avec un prix.',
    });
  }

  const check = (
    level: 'PRODUCT' | 'VARIANT',
    values: Values,
    code: string,
    prefix: string,
  ) => {
    const { errors } = validateAttributeValues(definitions, level, values);
    for (const [key, error] of Object.entries(errors)) {
      const label =
        definitions.find((entry) => entry.key === key)?.label ?? key;
      missing.push({
        code: `${code}:${key}`,
        message: `${prefix}« ${label} » : ${error}`,
      });
    }
  };
  check('PRODUCT', product.attributes, 'product', '');
  for (const variant of active) {
    const prefix = single ? '' : `Variante ${variant.sku} : `;
    if (!variant.hasPrice) {
      missing.push({
        code: `price:${variant.id}`,
        message: single
          ? 'Prix de vente manquant.'
          : `${prefix}prix de vente manquant.`,
      });
    }
    check('VARIANT', variant.attributes, `variant:${variant.id}`, prefix);
  }
  return missing;
}
