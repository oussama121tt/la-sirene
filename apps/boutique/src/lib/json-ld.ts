// Données structurées (schema.org), sérialisées sans risque pour être placées
// dans une balise <script type="application/ld+json">.
import type { ProductData } from './api/types';
import type { SettingsData } from './api/types';
import { absoluteUrl } from './site';

/**
 * « < » est échappé : un texte du catalogue contenant « </script> » ne peut
 * pas fermer la balise. U+2028 et U+2029 le sont aussi (fins de ligne JS).
 */
export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data)
    .replaceAll('<', '\\u003c')
    .replaceAll(' ', '\\u2028')
    .replaceAll(' ', '\\u2029');
}

const AVAILABILITY: Record<ProductData['stockStatus'], string> = {
  IN_STOCK: 'https://schema.org/InStock',
  LOW_STOCK: 'https://schema.org/LimitedAvailability',
  OUT_OF_STOCK: 'https://schema.org/OutOfStock',
  INCOMING: 'https://schema.org/PreOrder',
  ON_ORDER: 'https://schema.org/BackOrder',
};

export interface Crumb {
  name: string;
  /** Adresse relative (« /categorie/leurres »). */
  path: string;
}

/** Fil d'Ariane : la dernière entrée est la page courante. */
export function breadcrumbJsonLd(crumbs: Crumb[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: crumbs.map((crumb, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: crumb.name,
      item: absoluteUrl(crumb.path),
    })),
  };
}

/** Un produit, avec une offre par variante (prix en dinars tunisiens). */
export function productJsonLd(product: ProductData, path: string) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    description: product.shortDescription ?? product.seo.description,
    url: absoluteUrl(path),
    ...(product.images.length
      ? {
          // Adresses complètes : les moteurs ne connaissent pas la page.
          image: product.images.map((image) => absoluteUrl(image.urls['1600'])),
        }
      : {}),
    ...(product.brand
      ? { brand: { '@type': 'Brand', name: product.brand.name } }
      : {}),
    offers: product.variants.map((variant) => ({
      '@type': 'Offer',
      sku: variant.sku,
      url: absoluteUrl(`${path}?v=${encodeURIComponent(variant.sku)}`),
      price: variant.price,
      priceCurrency: 'TND',
      availability: AVAILABILITY[variant.stockStatus],
      itemCondition: 'https://schema.org/NewCondition',
    })),
    // Seulement s'il existe au moins un avis publié.
    ...(product.reviews.count > 0
      ? {
          aggregateRating: {
            '@type': 'AggregateRating',
            ratingValue: product.reviews.average,
            reviewCount: product.reviews.count,
          },
        }
      : {}),
  };
}

/**
 * L'organisation : le nom, le logo, et le téléphone et l'adresse saisis par
 * l'administrateur (rien n'est inventé : un champ vide est absent).
 */
export function organizationJsonLd(
  shop: Pick<SettingsData, 'name' | 'phone' | 'address'>,
) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: shop.name,
    url: absoluteUrl('/'),
    logo: absoluteUrl('/logo/logo-256.png'),
    ...(shop.phone ? { telephone: shop.phone } : {}),
    ...(shop.address
      ? { address: { '@type': 'PostalAddress', streetAddress: shop.address } }
      : {}),
  };
}
