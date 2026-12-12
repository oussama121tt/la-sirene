// De l'adresse aux filtres Meilisearch. Aucun texte reçu n'entre tel quel
// dans un filtre : les noms de champs viennent de la base (liste blanche), les
// nombres sont reconstruits et les textes sont échappés entre guillemets.
import { BadRequestException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { SearchQueryDto } from './search.dto.js';
import { slugsUnder, type CategoryNode, type Scope } from './search.scope.js';

const PREFIX = 'f.';
const MAX_VALUES = 30;
const MAX_VALUE_LENGTH = 100;
/** « 2,5-3 » : virgule ou point décimal. */
const RANGE = /^(\d{1,9}(?:[.,]\d{1,3})?)-(\d{1,9}(?:[.,]\d{1,3})?)$/;
/** Caractères de contrôle : aucune valeur de catalogue n'en contient. */
const CONTROL = /\p{Cc}/u;

export interface Query {
  params: SearchQueryDto;
  /** Les « f.<clé> », pas encore validés. */
  attributes: Map<string, string[]>;
}

export function parseQuery(raw: Record<string, unknown>): Query {
  const standard: Record<string, unknown> = {};
  const attributes = new Map<string, string[]>();
  for (const [name, value] of Object.entries(raw)) {
    if (!name.startsWith(PREFIX)) {
      standard[name] = value;
      continue;
    }
    const key = name.slice(PREFIX.length);
    const values = Array.isArray(value) ? value : [value];
    if (
      !/^[a-z0-9_]{1,80}$/.test(key) ||
      values.some((entry) => typeof entry !== 'string')
    ) {
      throw new BadRequestException('Filtre de caractéristique invalide.');
    }
    attributes.set(key, values as string[]);
  }
  const params = plainToInstance(SearchQueryDto, standard);
  const [error] = validateSync(params, {
    whitelist: true,
    forbidNonWhitelisted: true,
  });
  if (error) {
    const unknown = error.constraints?.whitelistValidation;
    throw new BadRequestException(
      unknown
        ? `Paramètre « ${error.property.slice(0, 40)} » inconnu.`
        : (Object.values(error.constraints ?? {})[0] ??
            'Paramètres de recherche invalides.'),
    );
  }
  return { params, attributes };
}

/** « 189,900 » → 189900, en entiers. */
export function toMillimes(value: string): number {
  const [units, decimals = ''] = value.replace(',', '.').split('.');
  return Number(units) * 1000 + Number(decimals.padEnd(3, '0'));
}

const quote = (value: string) =>
  `"${value.replaceAll('\\', '\\\\').replaceAll('"', '\\"')}"`;

const among = (field: string, values: string[]) =>
  `${field} IN [${values.map(quote).join(', ')}]`;

export type TermKind =
  | 'universe'
  | 'brand'
  | 'category'
  | 'technique'
  | 'subfamily'
  | 'promo'
  | 'inStock'
  | 'price'
  | 'attribute';

export interface Term {
  kind: TermKind;
  /** Clé de la caractéristique. */
  key?: string;
  filter: string;
}

export const categoryFilter = (scope: Scope, category: CategoryNode) =>
  among(
    category.type === 'FAMILY' ? 'family.slug' : 'techniques.slug',
    slugsUnder(scope, category),
  );

function attributeFilter(scope: Scope, key: string, raw: string[]): string {
  const definition = scope.attributes.get(key);
  const refuse = () =>
    new BadRequestException(`Filtre inconnu ou invalide : ${key}.`);
  if (!definition) {
    throw refuse();
  }
  const field = `attr_${definition.key}`;
  const { types } = definition;

  if (types.has('NUMBER') && raw.length === 1) {
    const range = RANGE.exec(raw[0]);
    if (range) {
      const [min, max] = [range[1], range[2]].map((text) =>
        Number(text.replace(',', '.')),
      );
      if (min > max) {
        throw refuse();
      }
      // « TO » : une même valeur doit être dans la plage (et non une valeur
      // au-dessus du minimum et une autre sous le maximum).
      return `${field} ${min} TO ${max}`;
    }
  }
  if (types.size === 1 && types.has('BOOLEAN')) {
    if (raw.length !== 1 || raw[0] !== 'true') {
      throw refuse();
    }
    return `${field} = true`;
  }

  const values = [...new Set(raw.flatMap((value) => value.split(',')))];
  const text = types.has('TEXT');
  const list = types.has('SELECT') || types.has('MULTISELECT');
  if (
    (!text && !list) ||
    values.length > MAX_VALUES ||
    values.some(
      (value) =>
        !value ||
        value.length > MAX_VALUE_LENGTH ||
        CONTROL.test(value) ||
        // Une liste n'accepte que ses choix ; un texte est libre.
        (!text && !definition.options.has(value)),
    )
  ) {
    throw refuse();
  }
  return among(field, values);
}

export function buildTerms({ params, attributes }: Query, scope: Scope) {
  const terms: Term[] = [];
  if (params.universe?.length) {
    terms.push({
      kind: 'universe',
      filter: among('universe.slug', params.universe),
    });
  }
  if (params.brand?.length) {
    // Marque inconnue ou inactive : aucun résultat, comme /api/products.
    terms.push({ kind: 'brand', filter: among('brand.slug', params.brand) });
  }
  // Inconnue ou inactive : aucun résultat, comme une marque.
  if (params.technique?.length) {
    terms.push({
      kind: 'technique',
      filter: among('techniques.slug', params.technique),
    });
  }
  if (params.subfamily?.length) {
    terms.push({
      kind: 'subfamily',
      filter: among('family.slug', params.subfamily),
    });
  }
  if (scope.selected) {
    terms.push({
      kind: 'category',
      filter: categoryFilter(scope, scope.selected),
    });
  }
  for (const kind of ['promo', 'inStock'] as const) {
    if (params[kind]) {
      terms.push({ kind, filter: `${kind} = ${params[kind] === 'true'}` });
    }
  }
  const min = params.priceMin ? toMillimes(params.priceMin) : null;
  const max = params.priceMax ? toMillimes(params.priceMax) : null;
  if (min !== null && max !== null && min > max) {
    throw new BadRequestException(
      'Le prix minimum doit être inférieur au maximum.',
    );
  }
  // Le produit est retenu si sa fourchette de prix croise la demande.
  if (min !== null) {
    terms.push({ kind: 'price', filter: `priceMax >= ${min}` });
  }
  if (max !== null) {
    terms.push({ kind: 'price', filter: `priceMin <= ${max}` });
  }
  for (const [key, values] of attributes) {
    terms.push({
      kind: 'attribute',
      key,
      filter: attributeFilter(scope, key, values),
    });
  }
  return terms;
}
