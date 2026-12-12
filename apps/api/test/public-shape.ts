// Confidentialité en liste blanche : toute clé d'une réponse publique doit
// être déclarée ici.
import { expect } from 'vitest';

const FORBIDDEN = new Set([
  'costPrice',
  'ean',
  'stock',
  'lowStockThreshold',
  'lowStockNotifiedAt',
  'outOfStockNotifiedAt',
  'availability',
  'delta',
  'stockBefore',
  'stockAfter',
  'operationId',
  'actorId',
  'userId',
  'userName',
  'adminUserId',
  'entityId',
  'entity',
  'action',
  'payloadHash',
  'email',
  'reason',
  'motif',
  'note',
  'reference',
  'passwordHash',
  'totpSecret',
  'tokenHash',
  'failedLoginCount',
  'lockedUntil',
  'lastLoginAt',
  'lastSeenAt',
  'expiresAt',
  'revokedAt',
  'readAt',
  'delivery',
  'fileName',
  'sha256',
  'counts',
  'errors',
  'sheets',
  'result',
  'productIds',
  'appliedAt',
  'before',
  'after',
  'success',
  'createdAt',
  'updatedAt',
  'stockMovements',
  'auditLog',
  'userAgent',
  'ip',
  'createdBy',
  'updatedBy',
  'searchText',
]);

const ALLOWED_KEYS: Record<string, Set<string>> = {
  home: new Set([
    'hero',
    'banner',
    'social',
    'universes',
    'brands',
    'newProducts',
    'promotions',
    'bestsellers',
  ]),
  banner: new Set(['title', 'slogan', 'text', 'ctaLabel', 'ctaHref']),
  social: new Set(['facebook', 'instagram', 'tiktok']),
  homeUniverse: new Set(['name', 'slug', 'image', 'productCount']),
  homeCategory: new Set(['name', 'slug', 'image']),
  imageUrls: new Set(['400', '800', '1600']),
  homeBrand: new Set(['name', 'slug', 'logo']),
  card: new Set([
    'href',
    'name',
    'brand',
    'image',
    'price',
    'priceMax',
    'compareAtPrice',
    'stockStatus',
    'rating',
  ]),
  rating: new Set(['average', 'count']),
  list: new Set(['items', 'total', 'page', 'limit']),
  detail: new Set([
    'id',
    'name',
    'slug',
    'shortDescription',
    'description',
    'brand',
    'family',
    'techniques',
    'images',
    'attributes',
    'axes',
    'variants',
    'price',
    'priceMax',
    'stockStatus',
    'seo',
    'reviews',
  ]),
  reviewSummary: new Set(['average', 'count', 'distribution']),
  variant: new Set([
    'id',
    'sku',
    'label',
    'attributes',
    'attributesFormatted',
    'price',
    'compareAtPrice',
    'stockStatus',
  ]),
  image: new Set(['urls', 'alt', 'width', 'height']),
  formattedAttribute: new Set(['label', 'value']),
  axis: new Set(['key', 'label', 'options']),
  axisOption: new Set(['value', 'label']),
  family: new Set(['name', 'slug', 'parents', 'universe']),
  breadcrumb: new Set(['name', 'slug']),
  category: new Set([
    'type',
    'name',
    'slug',
    'intro',
    'imageUrl',
    'productCount',
    'children',
  ]),
  categoryDetail: new Set([
    'name',
    'slug',
    'type',
    'intro',
    'image',
    'universe',
    'breadcrumbs',
    'children',
    'filters',
  ]),
  categoryChild: new Set(['name', 'slug', 'image']),
  filter: new Set(['key', 'label', 'type', 'unit', 'decimals', 'options']),
  filterOption: new Set(['id', 'label']),
  brand: new Set(['name', 'slug', 'logoUrl', 'productCount']),
  seo: new Set(['title', 'description']),
  search: new Set(['items', 'total', 'page', 'limit', 'facets']),
  facets: new Set([
    'universes',
    'brands',
    'techniques',
    'subfamilies',
    'priceMin',
    'priceMax',
    'attributes',
  ]),
  facetEntry: new Set(['slug', 'name', 'count']),
  facetAttribute: new Set([
    'key',
    'label',
    'type',
    'unit',
    'decimals',
    'options',
    'min',
    'max',
  ]),
  facetOption: new Set(['value', 'count']),
  suggest: new Set(['products', 'categories', 'brands']),
  suggestProduct: new Set(['name', 'href', 'image', 'price']),
  suggestLink: new Set(['name', 'href']),
};

/** Les clés dont le contenu diffère d'une réponse à l'autre. */
const NESTED_BY_KIND: Record<string, Record<string, string>> = {
  home: {
    hero: 'imageUrls',
    banner: 'banner',
    social: 'social',
    universes: 'homeUniverse',
  },
  search: { items: 'card', facets: 'facets' },
  facets: {
    universes: 'facetEntry',
    brands: 'facetEntry',
    techniques: 'facetEntry',
    subfamilies: 'facetEntry',
    attributes: 'facetAttribute',
  },
  facetAttribute: { options: 'facetOption' },
  suggest: {
    products: 'suggestProduct',
    categories: 'suggestLink',
    brands: 'suggestLink',
  },
  suggestProduct: { image: 'image' },
};
// Le fixture du test ne déclare aucune caractéristique : les deux objets
// `attributes` publics sont donc autorisés à rester vides. Ajouter une
// caractéristique au fixture exige de déclarer sa clé ici.
const ALLOWED_ATTRIBUTE_KEYS = new Set([
  'longueur',
  'type',
  'couleur',
  'diametre',
  'materiau',
  'etanche',
  'bool_test',
]);

export function assertPublicShape(
  value: unknown,
  kind: keyof typeof ALLOWED_KEYS,
) {
  if (Array.isArray(value))
    return value.forEach((entry) => assertPublicShape(entry, kind));
  if (value && typeof value === 'object') {
    for (const [key, child] of Object.entries(value)) {
      expect(FORBIDDEN.has(key)).toBe(false);
      expect(ALLOWED_KEYS[kind].has(key)).toBe(true);
      const children: Partial<Record<string, keyof typeof ALLOWED_KEYS>> = {
        techniques: 'homeCategory',
        families: 'homeCategory',
        brands: 'homeBrand',
        newProducts: 'card',
        promotions: 'card',
        bestsellers: 'card',
        items: 'card',
        brand: 'homeBrand',
        image: 'image',
        images: 'image',
        family: 'family',
        parents: 'breadcrumb',
        breadcrumbs: 'breadcrumb',
        universe: 'breadcrumb',
        axes: 'axis',
        options: kind === 'axis' ? 'axisOption' : 'filterOption',
        attributesFormatted: 'formattedAttribute',
        children: kind === 'categoryDetail' ? 'categoryChild' : 'category',
        filters: 'filter',
        seo: 'seo',
        rating: 'rating',
        reviews: 'reviewSummary',
      };
      const nestedKind = NESTED_BY_KIND[kind]?.[key] ?? children[key];
      if (nestedKind && child !== null) assertPublicShape(child, nestedKind);
      // `attributes` contient les valeurs métier brutes par clé de caractéristique.
      else if (key === 'attributes' && child && typeof child === 'object') {
        for (const attributeKey of Object.keys(child)) {
          expect(ALLOWED_ATTRIBUTE_KEYS.has(attributeKey)).toBe(true);
        }
        assertPrivateKeysAbsent(child);
      }
    }
  }
}

function assertPrivateKeysAbsent(value: unknown) {
  if (Array.isArray(value)) return value.forEach(assertPrivateKeysAbsent);
  if (value && typeof value === 'object') {
    for (const [key, child] of Object.entries(value)) {
      expect(FORBIDDEN.has(key)).toBe(false);
      assertPrivateKeysAbsent(child);
    }
  }
}
