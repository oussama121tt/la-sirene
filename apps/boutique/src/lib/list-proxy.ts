// Liste blanche de la route /api/liste de la boutique.

/** Les paramètres de /api/search qu'une liste peut envoyer. */
const ALLOWED = new Set([
  'q',
  'category',
  'universe',
  'brand',
  'subfamily',
  'technique',
  'promo',
  'inStock',
  'priceMin',
  'priceMax',
  'sort',
  'page',
  'limit',
  'facets',
]);
/** Caractéristiques : « f.taille », « f.couleur »… */
const ATTRIBUTE = /^f\.[a-z0-9_]{1,80}$/;

/** Ne garde que les paramètres connus ; tout autre nom est ignoré. */
export function allowedParams(source: URLSearchParams): URLSearchParams {
  const result = new URLSearchParams();
  for (const [name, value] of source) {
    if (ALLOWED.has(name) || ATTRIBUTE.test(name)) {
      result.append(name, value);
    }
  }
  return result;
}
