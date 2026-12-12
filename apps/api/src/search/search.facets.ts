// Facettes à comptage disjonctif : la facette en cours d'utilisation ne se
// filtre pas elle-même, pour que ses autres choix restent visibles.
import type { Index } from 'meilisearch';
import type { PrismaService } from '../prisma/prisma.service.js';
import type { SearchDocument } from './search.documents.js';
import { categoryFilter, type Term } from './search.filters.js';
import type { FilterableAttribute, Scope } from './search.scope.js';

/** « 189900 » millimes → « 189.900 », comme les prix des cartes. */
function dinars(millimes: number | undefined): string | null {
  if (millimes === undefined) {
    return null;
  }
  const value = BigInt(millimes);
  return `${value / 1000n}.${String(value % 1000n).padStart(3, '0')}`;
}

export async function buildFacets(
  prisma: PrismaService,
  index: Index<SearchDocument>,
  q: string,
  terms: Term[],
  scope: Scope,
  attributeKeys: string[],
) {
  const ask = async (filters: string[], facets: string[]) => {
    const result = await index.search(q, {
      filter: filters.length ? filters : undefined,
      facets,
      limit: 0,
    });
    return {
      counts: result.facetDistribution ?? {},
      stats: result.facetStats ?? {},
    };
  };
  const without = (skip: (term: Term) => boolean) =>
    terms.filter((term) => !skip(term)).map((term) => term.filter);

  const { selected } = scope;
  const family = selected?.type === 'FAMILY' ? selected : null;
  // La famille de tête : ses sous-familles restent proposées quand l'une
  // d'elles est choisie.
  const root = family?.parentId
    ? (scope.categories.find((entry) => entry.id === family.parentId) ?? null)
    : family;
  const subfamilyFilters = without(
    (term) => term.kind === 'category' || term.kind === 'subfamily',
  );
  if (root) {
    subfamilyFilters.push(categoryFilter(scope, root));
  } else if (selected) {
    subfamilyFilters.push(categoryFilter(scope, selected));
  }

  const [universe, brand, technique, subfamily, price, ...attributes] =
    await Promise.all([
      ask(
        without((term) => term.kind === 'universe'),
        ['universe.slug'],
      ),
      ask(
        without((term) => term.kind === 'brand'),
        ['brand.slug'],
      ),
      ask(
        without(
          (term) =>
            term.kind === 'technique' ||
            (term.kind === 'category' && selected?.type === 'TECHNIQUE'),
        ),
        ['techniques.slug'],
      ),
      ask(subfamilyFilters, ['family.slug']),
      ask(
        without((term) => term.kind === 'price'),
        ['priceMin', 'priceMax'],
      ),
      ...attributeKeys.map((key) =>
        ask(
          without((term) => term.key === key),
          [`attr_${key}`],
        ),
      ),
    ]);

  const universes = await prisma.universe.findMany({
    where: { isActive: true },
    orderBy: [{ position: 'asc' }, { name: 'asc' }],
    select: { name: true, slug: true },
  });
  const brands = await prisma.brand.findMany({
    where: { isActive: true },
    orderBy: [{ position: 'asc' }, { name: 'asc' }],
    select: { name: true, slug: true },
  });
  /** Dans l'ordre du catalogue, avec les seules valeurs présentes. */
  const named = (
    entries: { name: string; slug: string }[],
    counts: Record<string, number> = {},
  ) =>
    entries.flatMap(({ name, slug }) =>
      counts[slug] ? [{ slug, name, count: counts[slug] }] : [],
    );

  return {
    universes: named(universes, universe.counts['universe.slug']),
    brands: named(brands, brand.counts['brand.slug']),
    techniques: named(
      scope.categories.filter((entry) => entry.type === 'TECHNIQUE'),
      technique.counts['techniques.slug'],
    ),
    subfamilies: named(
      scope.categories.filter(
        (entry) =>
          entry.type === 'FAMILY' &&
          entry.parentId !== null &&
          (!root || entry.parentId === root.id),
      ),
      subfamily.counts['family.slug'],
    ),
    priceMin: dinars(price.stats.priceMin?.min),
    priceMax: dinars(price.stats.priceMax?.max),
    attributes: attributeKeys.flatMap((key, position) =>
      attributeFacet(
        scope.attributes.get(key)!,
        attributes[position].counts[`attr_${key}`] ?? {},
        attributes[position].stats[`attr_${key}`],
      ),
    ),
  };
}

/** Une plage pour les nombres, des choix comptés pour le reste. */
function attributeFacet(
  definition: FilterableAttribute,
  counts: Record<string, number>,
  stats: { min: number; max: number } | undefined,
) {
  const entries = Object.entries(counts);
  if (!entries.length) {
    return [];
  }
  const numeric = definition.types.size === 1 && definition.types.has('NUMBER');
  const type = numeric
    ? 'NUMBER'
    : ([...definition.types].find((entry) => entry !== 'NUMBER') ?? 'TEXT');
  return [
    {
      key: definition.key,
      label: definition.label,
      type,
      unit: definition.unit,
      decimals: definition.decimals,
      ...(numeric
        ? { min: stats?.min ?? null, max: stats?.max ?? null }
        : {
            options: entries
              .map(([value, count]) => ({ value, count }))
              .sort((a, b) => a.value.localeCompare(b.value, 'fr')),
          }),
    },
  ];
}
