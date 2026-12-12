// Réglages de l'index « products ».

/** Mots équivalents : chaque mot d'un groupe renvoie aux autres. */
const SYNONYM_GROUPS = [
  ['canne', 'cannes'],
  ['turlutte', 'turluttes', 'calamar', 'egi', 'egging'],
  ['jig', 'jigs', 'jigging'],
  ['surf', 'surfcasting', 'surf casting'],
  ['spinning', 'lancer'],
  ['moulinet', 'moulinets'],
  ['perle', 'perles'],
  ['hamecon', 'hameçon', 'hameçons'],
  ['sac', 'bagagerie'],
];

export const SYNONYMS = Object.fromEntries(
  SYNONYM_GROUPS.flatMap((group) =>
    group.map((word) => [word, group.filter((other) => other !== word)]),
  ),
);

/** Au-delà, la pagination s'arrête (défaut de Meilisearch : 1 000). */
const MAX_TOTAL_HITS = 20_000;

export function indexSettings(attributeKeys: string[]) {
  const attributes = attributeKeys.map((key) => `attr_${key}`);
  return {
    searchableAttributes: [
      'name',
      'brand.name',
      'family.name',
      'family.parents',
      'techniques.name',
      'skus',
      ...attributes,
      'shortDescription',
    ],
    filterableAttributes: [
      'universe.slug',
      'brand.slug',
      'family.slug',
      'techniques.slug',
      'promo',
      'inStock',
      'priceMin',
      'priceMax',
      ...attributes,
    ],
    sortableAttributes: ['priceMin', 'createdAt', 'name'],
    // « sort » d'abord : un tri demandé passe avant la pertinence. Sans tri
    // demandé, cette règle n'a aucun effet.
    rankingRules: [
      'sort',
      'words',
      'typo',
      'proximity',
      'attribute',
      'exactness',
    ],
    localizedAttributes: [
      {
        attributePatterns: [
          'name',
          'shortDescription',
          'brand.name',
          'family.name',
          'techniques.name',
        ],
        locales: ['fra' as const],
      },
    ],
    // Une référence se tape exactement.
    typoTolerance: { disableOnAttributes: ['skus'] },
    synonyms: SYNONYMS,
    pagination: { maxTotalHits: MAX_TOTAL_HITS },
    faceting: { maxValuesPerFacet: 200 },
  };
}
