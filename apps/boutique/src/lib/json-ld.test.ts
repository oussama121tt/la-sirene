import type { ProductData } from './api/types';
import {
  breadcrumbJsonLd,
  organizationJsonLd,
  productJsonLd,
  serializeJsonLd,
} from './json-ld';

beforeEach(() => vi.stubEnv('SITE_URL', 'https://la-sirene.tn'));
afterEach(() => vi.unstubAllEnvs());

const variant = (
  sku: string,
  price: string,
  stockStatus: ProductData['stockStatus'],
): ProductData['variants'][number] => ({
  id: sku,
  sku,
  label: '',
  attributes: {},
  attributesFormatted: [],
  price,
  compareAtPrice: null,
  stockStatus,
});

const product: ProductData = {
  id: 'p1',
  name: 'Turlutte test',
  slug: 'turlutte-test',
  shortDescription: 'Pour le calamar.',
  description: null,
  brand: { name: 'Sele', slug: 'sele' },
  family: null,
  techniques: [],
  images: [
    {
      urls: {
        '400': 'a-400',
        '800': 'a-800',
        '1600': 'https://api/a-1600.webp',
      },
      alt: 'photo',
      width: 1600,
      height: 1200,
    },
  ],
  attributes: [],
  axes: [],
  variants: [
    variant('T-1', '18.900', 'IN_STOCK'),
    variant('T 2', '20.900', 'OUT_OF_STOCK'),
  ],
  price: '18.900',
  priceMax: '20.900',
  stockStatus: 'IN_STOCK',
  seo: { title: 't', description: 'd' },
  reviews: { average: 0, count: 0, distribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 } },
};

describe('serializeJsonLd', () => {
  it('échappe « < » : un texte ne peut pas fermer la balise', () => {
    const name = '</script><img src=x onerror=alert(1)>';
    const text = serializeJsonLd({ name });
    expect(text).not.toContain('<');
    expect(text).not.toContain('</script>');
    expect(JSON.parse(text).name).toBe(name);
  });

  it('échappe aussi U+2028 et U+2029', () => {
    const ls = String.fromCharCode(0x2028);
    const ps = String.fromCharCode(0x2029);
    const name = `a${ls}b${ps}c`;
    const text = serializeJsonLd({ name });
    expect(text.includes(ls) || text.includes(ps)).toBe(false);
    expect(JSON.parse(text).name).toBe(name);
  });
});

describe('données structurées', () => {
  it('Product : une offre par variante, en dinars tunisiens', () => {
    const data = productJsonLd(product, '/produit/turlutte-test');
    expect(data).toMatchObject({
      '@type': 'Product',
      name: 'Turlutte test',
      url: 'https://la-sirene.tn/produit/turlutte-test',
      image: ['https://api/a-1600.webp'],
      brand: { '@type': 'Brand', name: 'Sele' },
    });
    expect(data.offers).toHaveLength(2);
    expect(data.offers[0]).toMatchObject({
      sku: 'T-1',
      price: '18.900',
      priceCurrency: 'TND',
      availability: 'https://schema.org/InStock',
      url: 'https://la-sirene.tn/produit/turlutte-test?v=T-1',
    });
    expect(data.offers[1]).toMatchObject({
      availability: 'https://schema.org/OutOfStock',
      url: 'https://la-sirene.tn/produit/turlutte-test?v=T%202',
    });
  });

  it('aggregateRating seulement s’il existe au moins un avis publié', () => {
    expect(productJsonLd(product, '/produit/turlutte-test')).not.toHaveProperty(
      'aggregateRating',
    );
    const withReviews = {
      ...product,
      reviews: { average: 4.5, count: 12, distribution: { 1: 0, 2: 0, 3: 1, 4: 5, 5: 6 } },
    };
    expect(productJsonLd(withReviews, '/produit/turlutte-test')).toMatchObject({
      aggregateRating: {
        '@type': 'AggregateRating',
        ratingValue: 4.5,
        reviewCount: 12,
      },
    });
  });

  it('traduit chaque état du stock', () => {
    const status = (stockStatus: ProductData['stockStatus']) =>
      productJsonLd(
        { ...product, variants: [variant('X', '1.000', stockStatus)] },
        '/produit/x',
      ).offers[0].availability;
    expect(status('LOW_STOCK')).toBe('https://schema.org/LimitedAvailability');
    expect(status('INCOMING')).toBe('https://schema.org/PreOrder');
    expect(status('ON_ORDER')).toBe('https://schema.org/BackOrder');
  });

  it('BreadcrumbList : positions et adresses absolues', () => {
    expect(
      breadcrumbJsonLd([
        { name: 'Accueil', path: '/' },
        { name: 'Leurres', path: '/categorie/leurres' },
      ]).itemListElement,
    ).toEqual([
      {
        '@type': 'ListItem',
        position: 1,
        name: 'Accueil',
        item: 'https://la-sirene.tn/',
      },
      {
        '@type': 'ListItem',
        position: 2,
        name: 'Leurres',
        item: 'https://la-sirene.tn/categorie/leurres',
      },
    ]);
  });

  it('Organization : nom, logo, téléphone et adresse saisis, rien d’inventé', () => {
    const data = organizationJsonLd({
      name: 'La Sirène',
      phone: '+21622345678',
      address: 'Rue du Port, Sfax',
    });
    expect(data).toMatchObject({
      '@type': 'Organization',
      name: 'La Sirène',
      logo: 'https://la-sirene.tn/logo/logo-256.png',
      telephone: '+21622345678',
      address: { '@type': 'PostalAddress', streetAddress: 'Rue du Port, Sfax' },
    });
  });

  it('Organization : un champ vide est absent', () => {
    const data = organizationJsonLd({
      name: 'La Sirène',
      phone: null,
      address: null,
    });
    expect(Object.keys(data)).not.toContain('telephone');
    expect(Object.keys(data)).not.toContain('address');
  });
});
