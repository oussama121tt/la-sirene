// État du formulaire d'une fiche : valeurs saisies, ce qui a changé, et où
// afficher les erreurs de l'API.
import type { AttributeValues } from '../components/attribute-fields';

import type { AttributeDefinition } from './attributes';
import { priceInput, priceValue } from './money';
import type {
  Availability,
  Product,
  ProductPatch,
  Variant,
  VariantInput,
} from './products';

export interface VariantForm {
  price: string;
  compareAtPrice: string;
  costPrice: string;
  sku: string;
  ean: string;
  lowStockThreshold: string;
  availability: Availability;
  attributes: AttributeValues;
  /** À la création d'une variante seulement. */
  initialStock: string;
}

export interface ProductForm {
  name: string;
  slug: string;
  brandId: string;
  shortDescription: string;
  description: string;
  familyId: string;
  techniqueIds: string[];
  attributes: AttributeValues;
  /** Produit sans déclinaison : sa seule variante. Sinon null. */
  single: VariantForm | null;
}

export type Section =
  'informations' | 'categories' | 'photos' | 'caracteristiques' | 'prix';

/**
 * « 4.2 » avec 2 décimales → « 4,20 ». Une saisie incorrecte ou trop précise
 * est laissée telle quelle : l'API la refusera.
 */
export function formatNumber(text: string, decimals: number): string {
  const match = /^(-?\d{1,9})(?:[.,](\d*))?$/.exec(text.trim());
  if (!match) {
    return text;
  }
  const fraction = (match[2] ?? '').replace(/0+$/, '');
  if (fraction.length > decimals) {
    return text;
  }
  return decimals ? `${match[1]},${fraction.padEnd(decimals, '0')}` : match[1];
}

/** Valeurs de l'API → champs : les nombres prennent une virgule. */
export function toFields(
  definitions: AttributeDefinition[],
  values: Record<string, unknown>,
): AttributeValues {
  const result: AttributeValues = {};
  for (const { key, decimals } of definitions) {
    const value = values[key];
    if (typeof value === 'number') {
      result[key] = formatNumber(String(value), decimals);
    } else if (value !== undefined && value !== null) {
      result[key] = value as string | boolean | string[];
    }
  }
  return result;
}

/** Champs vides retirés : « rien » et « absent » se valent. */
export function filled(values: AttributeValues): AttributeValues {
  return Object.fromEntries(
    Object.entries(values).filter(
      ([, value]) =>
        value !== '' && !(Array.isArray(value) && value.length === 0),
    ),
  );
}

export function variantForm(
  variant: Variant | null,
  definitions: AttributeDefinition[],
): VariantForm {
  return {
    price: priceInput(variant?.price),
    compareAtPrice: priceInput(variant?.compareAtPrice),
    costPrice: priceInput(variant?.costPrice),
    sku: variant?.sku ?? '',
    ean: variant?.ean ?? '',
    lowStockThreshold: String(variant?.lowStockThreshold ?? 3),
    availability: variant?.availability ?? 'OUT_OF_STOCK',
    attributes: toFields(definitions, variant?.attributes ?? {}),
    initialStock: '',
  };
}

export function productForm(product: Product): ProductForm {
  return {
    name: product.name,
    slug: product.slug,
    brandId: product.brand?.id ?? '',
    shortDescription: product.shortDescription ?? '',
    description: product.description ?? '',
    familyId: product.family?.id ?? '',
    techniqueIds: product.techniques.map((entry) => entry.id),
    attributes: toFields(product.definitions.product, product.attributes),
    single:
      product.variants.length === 1
        ? variantForm(product.variants[0], product.definitions.variant)
        : null,
  };
}

const same = (a: unknown, b: unknown) => {
  const stable = (value: unknown): unknown =>
    value && typeof value === 'object' && !Array.isArray(value)
      ? Object.keys(value)
          .sort()
          .map((key) => [key, stable((value as Record<string, unknown>)[key])])
      : Array.isArray(value)
        ? [...value].sort()
        : value;
  return JSON.stringify(stable(a)) === JSON.stringify(stable(b));
};

function variantChanges(
  before: VariantForm,
  after: VariantForm,
  admin: boolean,
): VariantInput {
  const input: VariantInput = {};
  for (const key of ['price', 'compareAtPrice'] as const) {
    if (before[key] !== after[key]) {
      input[key] = priceValue(after[key]);
    }
  }
  // Jamais envoyé par un autre rôle : l'API le refuserait.
  if (admin && before.costPrice !== after.costPrice) {
    input.costPrice = priceValue(after.costPrice);
  }
  if (before.sku !== after.sku) {
    input.sku = after.sku;
  }
  if (before.ean !== after.ean) {
    input.ean = after.ean;
  }
  if (before.lowStockThreshold !== after.lowStockThreshold) {
    input.lowStockThreshold = integer(after.lowStockThreshold);
  }
  if (before.availability !== after.availability) {
    input.availability = after.availability;
  }
  if (!same(filled(before.attributes), filled(after.attributes))) {
    input.attributes = filled(after.attributes);
  }
  return input;
}

/** Un entier saisi ; sinon le texte, que l'API refusera sous le champ. */
const integer = (text: string) =>
  /^\d{1,6}$/.test(text.trim()) ? Number(text) : text;

/** Création d'une variante : seulement ce qui est rempli. */
export function newVariant(form: VariantForm, admin: boolean): VariantInput {
  const empty = variantForm(null, []);
  const input = variantChanges(empty, form, admin);
  input.attributes = filled(form.attributes);
  if (form.initialStock.trim()) {
    input.initialStock = integer(form.initialStock);
  }
  return input;
}

export function variantPatch(
  variant: Variant,
  definitions: AttributeDefinition[],
  form: VariantForm,
  admin: boolean,
): VariantInput {
  return variantChanges(variantForm(variant, definitions), form, admin);
}

/** Ce qu'il faut envoyer ; objet vide : rien n'a changé. */
export function productPatch(
  base: ProductForm,
  form: ProductForm,
  admin: boolean,
): ProductPatch {
  const patch: ProductPatch = {};
  if (base.name !== form.name) {
    patch.name = form.name;
  }
  if (base.slug !== form.slug) {
    patch.slug = form.slug;
  }
  if (base.brandId !== form.brandId) {
    patch.brandId = form.brandId || null;
  }
  if (base.shortDescription !== form.shortDescription) {
    patch.shortDescription = form.shortDescription;
  }
  if (base.description !== form.description) {
    patch.description = form.description;
  }
  if (
    base.familyId !== form.familyId ||
    !same(base.techniqueIds, form.techniqueIds)
  ) {
    patch.categoryIds = [form.familyId, ...form.techniqueIds];
  }
  if (!same(filled(base.attributes), filled(form.attributes))) {
    patch.attributes = filled(form.attributes);
  }
  if (base.single && form.single) {
    const variant = variantChanges(base.single, form.single, admin);
    if (Object.keys(variant).length) {
      patch.defaultVariant = variant;
    }
  }
  return patch;
}

/**
 * Le serveur a changé (variante ajoutée, statut…) : on reprend ses valeurs,
 * sauf pour les champs que l'utilisateur a modifiés sans les enregistrer.
 */
export function mergeForm(
  before: ProductForm,
  after: ProductForm,
  current: ProductForm,
): ProductForm {
  const merged = { ...after };
  for (const key of Object.keys(after) as (keyof ProductForm)[]) {
    if (
      !same(before[key], current[key]) &&
      !(key === 'single' && !after.single)
    ) {
      (merged as Record<string, unknown>)[key] = current[key];
    }
  }
  return merged;
}

const INFORMATION = [
  'name',
  'slug',
  'brandId',
  'shortDescription',
  'description',
];

/** Section et champ d'une clé d'erreur de l'API. */
export function errorTarget(key: string): { section: Section; field: string } {
  if (INFORMATION.includes(key)) {
    return { section: 'informations', field: `field-${key}` };
  }
  if (key === 'categoryIds') {
    return { section: 'categories', field: 'section-categories' };
  }
  if (key.startsWith('attributes.')) {
    return {
      section: 'caracteristiques',
      field: `attr-product-${key.slice('attributes.'.length)}`,
    };
  }
  if (key.startsWith('defaultVariant.attributes.')) {
    return {
      section: 'caracteristiques',
      field: `attr-variant-${key.slice('defaultVariant.attributes.'.length)}`,
    };
  }
  return {
    section: 'prix',
    field: `field-${key.replace('defaultVariant.', '')}`,
  };
}

/** Section d'un manque annoncé par la publication. */
export function missingTarget(
  code: string,
  single: boolean,
): { section: Section; field?: string } {
  if (code === 'photo') {
    return { section: 'photos' };
  }
  if (code === 'family') {
    return { section: 'categories' };
  }
  if (code === 'variant' && single) {
    return { section: 'prix', field: 'single-active' };
  }
  if (code.startsWith('product:')) {
    return {
      section: 'caracteristiques',
      field: `attr-product-${code.slice('product:'.length)}`,
    };
  }
  const variant = /^variant:[^:]+:(.+)$/.exec(code);
  if (variant && single) {
    return { section: 'caracteristiques', field: `attr-variant-${variant[1]}` };
  }
  return { section: 'prix', field: single ? 'field-price' : undefined };
}
