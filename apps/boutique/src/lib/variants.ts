// Choix des déclinaisons : de la sélection par axes à la variante, et
// inversement. Fonctions pures, sans accès au réseau.
import type { ProductData } from './api/types';

export type Variant = ProductData['variants'][number];
export type Axis = ProductData['axes'][number];
/** Pour chaque axe (clé de caractéristique), la valeur choisie. */
export type Selection = Record<string, unknown>;

/** Une variante porte la valeur : égale, ou comprise dans une liste. */
export function hasValue(variant: Variant, key: string, value: unknown) {
  const raw = variant.attributes?.[key];
  return Array.isArray(raw)
    ? raw.some((entry) => Object.is(entry, value))
    : Object.is(raw, value);
}

const matches = (variant: Variant, selection: Selection) =>
  Object.entries(selection).every(([key, value]) =>
    hasValue(variant, key, value),
  );

/** Compare deux prix « 12.500 » en millimes entiers (jamais de flottant). */
function compare(a: string, b: string): number {
  const millimes = (text: string) => {
    const [units, decimals = ''] = text.split('.');
    return BigInt(units) * 1000n + BigInt(decimals.padEnd(3, '0'));
  };
  const [x, y] = [millimes(a), millimes(b)];
  return x < y ? -1 : x > y ? 1 : 0;
}

/** La moins chère parmi celles en stock, sinon la moins chère de toutes. */
export function defaultVariant(variants: Variant[]): Variant | null {
  if (variants.length === 0) return null;
  const available = variants.filter(
    (variant) => variant.stockStatus !== 'OUT_OF_STOCK',
  );
  const pool = available.length ? available : variants;
  return pool.reduce((best, variant) =>
    compare(variant.price, best.price) < 0 ? variant : best,
  );
}

/** La variante d'un « ?v=<sku> » ; un code inconnu est ignoré. */
export function variantBySku(
  variants: Variant[],
  sku: string | null | undefined,
): Variant | null {
  return (sku && variants.find((variant) => variant.sku === sku)) || null;
}

/** Les axes où un choix existe : un seul choix possible n'est pas un choix. */
export function choiceAxes(axes: Axis[]): Axis[] {
  return axes.filter((axis) => axis.options.length > 1);
}

/** Les axes à une seule valeur : montrés en information, sans sélecteur. */
export function fixedAxes(axes: Axis[]): Axis[] {
  return axes.filter((axis) => axis.options.length === 1);
}

/** Les valeurs choisies par une variante, pour chaque axe. */
export function selectionOf(variant: Variant, axes: Axis[]): Selection {
  const selection: Selection = {};
  for (const axis of axes) {
    const raw = variant.attributes?.[axis.key];
    const value = Array.isArray(raw)
      ? (axis.options.find((option) =>
          hasValue(variant, axis.key, option.value),
        )?.value ?? raw[0])
      : raw;
    if (value !== undefined) selection[axis.key] = value;
  }
  return selection;
}

/**
 * Une valeur est proposée si, avec les autres choix en cours, une variante
 * existe. Sinon elle est désactivée.
 */
export function isAvailable(
  variants: Variant[],
  selection: Selection,
  key: string,
  value: unknown,
): boolean {
  const { [key]: _current, ...others } = selection;
  return variants.some(
    (variant) => hasValue(variant, key, value) && matches(variant, others),
  );
}

/** Le choix d'une valeur : la variante qui garde les autres choix. */
export function chooseValue(
  variants: Variant[],
  selection: Selection,
  key: string,
  value: unknown,
): Variant | null {
  const { [key]: _current, ...others } = selection;
  return defaultVariant(
    variants.filter(
      (variant) => hasValue(variant, key, value) && matches(variant, others),
    ),
  );
}
