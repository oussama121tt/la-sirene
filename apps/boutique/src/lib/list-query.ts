// L'état d'une liste (filtres, tri, page) tient tout entier dans l'adresse.
// Ce fichier lit une adresse, la nettoie (liste blanche) et la reconstruit :
// il sert au serveur comme au navigateur. Les noms de paramètres sont ceux de
// /api/search ; la catégorie, la marque ou les promos viennent de la route.

export const PAGE_SIZE = 24;
/** 50 pages de 24 : au-delà, rien n'est affiché de plus. */
export const MAX_PAGE = 50;

export const SORTS = [
  { value: 'relevance', label: 'Pertinence' },
  { value: 'newest', label: 'Nouveautés' },
  { value: 'price_asc', label: 'Prix croissant' },
  { value: 'price_desc', label: 'Prix décroissant' },
  { value: 'name', label: 'Nom' },
] as const;
export type Sort = (typeof SORTS)[number]['value'];

export interface ListFilters {
  q: string;
  universe: string[];
  subfamily: string[];
  technique: string[];
  brand: string[];
  /** Millimes décimaux, au format « 12.5 ». */
  priceMin: string | null;
  priceMax: string | null;
  inStock: boolean;
  promo: boolean;
  /** Par clé de caractéristique : une plage « 2.5-3 », « true » ou des choix. */
  attributes: Record<string, string[]>;
  sort: Sort | null;
  page: number;
}

export const EMPTY_FILTERS: ListFilters = {
  q: '',
  universe: [],
  subfamily: [],
  technique: [],
  brand: [],
  priceMin: null,
  priceMax: null,
  inStock: false,
  promo: false,
  attributes: {},
  sort: null,
  page: 1,
};

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const PRICE = /^\d{1,6}(?:\.\d{1,3})?$/;
const NUMBER = '\\d{1,9}(?:\\.\\d{1,3})?';
const RANGE = new RegExp(`^(${NUMBER})-(${NUMBER})$`);
const KEY = /^[a-z0-9_]{1,80}$/;
const CONTROL = /\p{Cc}/u;
const MAX_VALUES = 30;
const MAX_KEYS = 20;
const ATTRIBUTE = 'f.';

/** « 2,5 » ou « 2.5 » → « 2.5 » ; null si ce n'est pas un nombre. */
export function normalizeNumber(text: string): string | null {
  const value = text.trim().replace(',', '.');
  return PRICE.test(value) ? value : null;
}

const slugs = (values: string[]) =>
  [...new Set(values.flatMap((value) => value.split(',')))]
    .filter((value) => SLUG.test(value))
    .slice(0, 20);

/** Lit une adresse : tout ce qui est inconnu ou invalide est ignoré. */
export function parseListQuery(source: URLSearchParams): ListFilters {
  const sort = source.get('sort');
  const page = Number(source.get('page'));
  const attributes: Record<string, string[]> = {};
  for (const key of new Set(source.keys())) {
    if (!key.startsWith(ATTRIBUTE)) {
      continue;
    }
    const name = key.slice(ATTRIBUTE.length);
    if (!KEY.test(name) || Object.keys(attributes).length >= MAX_KEYS) {
      continue;
    }
    const values = [...new Set(source.getAll(key))]
      .filter(
        (value) =>
          value.length > 0 && value.length <= 100 && !CONTROL.test(value),
      )
      .slice(0, MAX_VALUES);
    if (values.length) {
      attributes[name] = values;
    }
  }
  return {
    q: (source.get('q') ?? '').trim().slice(0, 100),
    universe: slugs(source.getAll('universe')),
    subfamily: slugs(source.getAll('subfamily')),
    technique: slugs(source.getAll('technique')),
    brand: slugs(source.getAll('brand')),
    priceMin: normalizeNumber(source.get('priceMin') ?? ''),
    priceMax: normalizeNumber(source.get('priceMax') ?? ''),
    inStock: source.get('inStock') === 'true',
    promo: source.get('promo') === 'true',
    attributes,
    sort: SORTS.some((entry) => entry.value === sort) ? (sort as Sort) : null,
    page: Number.isInteger(page) && page >= 1 ? Math.min(page, MAX_PAGE) : 1,
  };
}

/** Un objet de paramètres de page Next → URLSearchParams. */
export function toURLSearchParams(
  record: Record<string, string | string[] | undefined>,
): URLSearchParams {
  const result = new URLSearchParams();
  for (const [key, value] of Object.entries(record)) {
    for (const entry of Array.isArray(value) ? value : [value]) {
      if (entry !== undefined) {
        result.append(key, entry);
      }
    }
  }
  return result;
}

/** Les paramètres communs à l'adresse du navigateur et à celle de l'API. */
function append(result: URLSearchParams, filters: ListFilters) {
  if (filters.q) result.set('q', filters.q);
  for (const name of ['universe', 'subfamily', 'technique', 'brand'] as const) {
    for (const value of filters[name]) result.append(name, value);
  }
  if (filters.priceMin) result.set('priceMin', filters.priceMin);
  if (filters.priceMax) result.set('priceMax', filters.priceMax);
  if (filters.inStock) result.set('inStock', 'true');
  if (filters.promo) result.set('promo', 'true');
  for (const [key, values] of Object.entries(filters.attributes)) {
    for (const value of values) result.append(`${ATTRIBUTE}${key}`, value);
  }
  if (filters.sort) result.set('sort', filters.sort);
}

/** L'adresse du navigateur (sans la route) : « ?brand=sele&page=2 ». */
export function toQueryString(filters: ListFilters): string {
  const result = new URLSearchParams();
  append(result, filters);
  if (filters.page > 1) result.set('page', String(filters.page));
  const text = result.toString();
  return text ? `?${text}` : '';
}

/** Ce que la route impose : une catégorie, une marque ou les promos. */
export type ListBase =
  | { kind: 'category'; slug: string }
  | { kind: 'brand'; slug: string }
  | { kind: 'universe'; slug: string }
  | { kind: 'promo' }
  /** La recherche : tout vient de « q » et des filtres. */
  | { kind: 'search' };

/** La demande envoyée à /api/search (page 1 = avec les facettes). */
export function toApiParams(
  base: ListBase,
  filters: ListFilters,
  options: { page: number; facets: boolean; limit?: number },
): URLSearchParams {
  const result = new URLSearchParams();
  append(result, filters);
  if (base.kind === 'category') result.set('category', base.slug);
  if (base.kind === 'brand') {
    result.delete('brand');
    result.set('brand', base.slug);
  }
  if (base.kind === 'universe') {
    result.delete('universe');
    result.set('universe', base.slug);
  }
  if (base.kind === 'promo') result.set('promo', 'true');
  result.set('limit', String(options.limit ?? PAGE_SIZE));
  if (options.page > 1) result.set('page', String(options.page));
  if (!options.facets) result.set('facets', 'false');
  return result;
}

/** Une plage de nombres : « 2.5-3 ». */
export function parseRange(
  value: string | undefined,
): { min: string; max: string } | null {
  const match = value ? RANGE.exec(value) : null;
  return match ? { min: match[1], max: match[2] } : null;
}

/** Filtres posés par l'utilisateur (le tri et la page n'en sont pas). */
export function activeCount(filters: ListFilters, hidden: string[] = []) {
  const skip = new Set(hidden);
  let count = 0;
  for (const name of ['universe', 'subfamily', 'technique', 'brand'] as const) {
    if (!skip.has(name)) count += filters[name].length;
  }
  if (filters.priceMin || filters.priceMax) count += 1;
  if (filters.inStock) count += 1;
  if (filters.promo && !skip.has('promo')) count += 1;
  for (const values of Object.values(filters.attributes)) {
    count += values.length;
  }
  return count;
}

/** Vrai si la page diffère de la liste sans filtre ni tri. */
export function isRefined(filters: ListFilters, hidden: string[] = []) {
  return activeCount(filters, hidden) > 0 || filters.sort !== null;
}

/** Les mêmes filtres, sans les filtres posés par l'utilisateur. */
export function cleared(filters: ListFilters): ListFilters {
  return { ...EMPTY_FILTERS, q: filters.q, sort: filters.sort };
}

/** « 12.500 » → « 12,5 » : virgule française, sans zéros inutiles. */
export function frenchNumber(value: string | number): string {
  const text = String(value);
  const [units, decimals = ''] = text.split('.');
  const trimmed = decimals.replace(/0+$/, '');
  return trimmed ? `${units},${trimmed}` : units;
}

/** Compare deux nombres décimaux écrits « 12.5 », en millièmes entiers. */
export function compareDecimals(a: string, b: string): number {
  const thousandths = (text: string) => {
    const [units, decimals = ''] = text.split('.');
    return BigInt(units) * 1000n + BigInt(decimals.padEnd(3, '0'));
  };
  const [x, y] = [thousandths(a), thousandths(b)];
  return x < y ? -1 : x > y ? 1 : 0;
}
