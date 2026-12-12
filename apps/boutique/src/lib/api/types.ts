import type {
  ProductCardData,
  ProductImage,
} from '../../components/catalogue/types';

/** Textes de la bannière (valeurs d'origine si l'administrateur n'a rien saisi). */
export interface BannerData {
  title: string;
  slogan: string;
  text: string;
  ctaLabel: string;
  /** Toujours une adresse interne, qui commence par « / ». */
  ctaHref: string;
}
export interface SocialData {
  facebook: string | null;
  instagram: string | null;
  tiktok: string | null;
}
export interface HomeData {
  /** Photos de la bannière (400, 800, 1600 px), dans l'ordre ; peut être vide. */
  hero?: Record<'400' | '800' | '1600', string>[];
  banner: BannerData;
  social: SocialData;
  universes: {
    name: string;
    slug: string;
    image: Record<string, string> | null;
    productCount: number;
  }[];
  brands: { name: string; slug: string; logo: Record<string, string> | null }[];
  newProducts: ProductCardData[];
  promotions: ProductCardData[];
  /** Vide tant qu'il n'y a pas assez de ventes. */
  bestsellers: ProductCardData[];
}
export interface UniverseCard {
  name: string;
  slug: string;
  image: Record<string, string> | null;
  productCount: number;
}
export interface UniverseData {
  name: string;
  slug: string;
  intro: string | null;
  image: Record<string, string> | null;
  productCount: number;
  families: UniverseCard[];
  /** Seulement pour Pêche. */
  techniques: UniverseCard[];
}
export interface CategoryNode {
  type: 'FAMILY' | 'TECHNIQUE';
  name: string;
  slug: string;
  intro: string | null;
  imageUrl: Record<string, string> | null;
  productCount: number;
  children: CategoryNode[];
}
export type CategoriesData = CategoryNode[];
export interface CategoryData {
  name: string;
  slug: string;
  type: 'FAMILY' | 'TECHNIQUE';
  intro: string | null;
  image: Record<string, string> | null;
  universe: { name: string; slug: string } | null;
  breadcrumbs: { name: string; slug: string }[];
  children: {
    name: string;
    slug: string;
    image: Record<string, string> | null;
  }[];
  filters: {
    key: string;
    label: string;
    type: string;
    unit: string | null;
    decimals: number;
    options: unknown;
  }[];
}
export interface ProductsData {
  items: ProductCardData[];
  total: number;
  page: number;
  limit: number;
}
export interface ProductData {
  id: string;
  name: string;
  slug: string;
  shortDescription: string | null;
  description: string | null;
  brand: { name: string; slug: string } | null;
  family: {
    name: string;
    slug: string;
    parents: { name: string; slug: string }[];
    universe: { name: string; slug: string } | null;
  } | null;
  techniques: { name: string; slug: string }[];
  images: ProductImage[];
  attributes: { label: string; value: string }[];
  axes: {
    key: string;
    label: string;
    options: { value: string; label: string }[];
  }[];
  variants: {
    id: string;
    sku: string;
    label: string;
    attributes: Record<string, unknown>;
    attributesFormatted: { label: string; value: string }[];
    price: string;
    compareAtPrice: string | null;
    stockStatus: ProductCardData['stockStatus'];
  }[];
  price: string;
  priceMax: string;
  stockStatus: ProductCardData['stockStatus'];
  seo: { title: string; description: string };
  reviews: {
    average: number;
    count: number;
    distribution: Record<1 | 2 | 3 | 4 | 5, number>;
  };
}
export type BrandsData = {
  name: string;
  slug: string;
  logoUrl: Record<string, string> | null;
}[];
export interface FacetEntry {
  slug: string;
  name: string;
  count: number;
}
export interface AttributeFacet {
  key: string;
  label: string;
  /** NUMBER, BOOLEAN, SELECT, MULTISELECT ou TEXT. */
  type: string;
  unit: string | null;
  decimals: number;
  /** Pour les nombres : l'étendue réelle. */
  min?: number | null;
  max?: number | null;
  /** Pour le reste : les choix présents, comptés. */
  options?: { value: string; count: number }[];
}
export interface Facets {
  universes?: FacetEntry[];
  brands: FacetEntry[];
  techniques: FacetEntry[];
  subfamilies: FacetEntry[];
  priceMin: string | null;
  priceMax: string | null;
  attributes: AttributeFacet[];
}
export interface SearchData {
  items: ProductCardData[];
  total: number;
  page: number;
  limit: number;
  /** Absentes quand la demande porte facets=false. */
  facets?: Facets | null;
}

/** Réponse de /api/search/suggest (appelée depuis le navigateur). */
export interface SuggestData {
  products: {
    name: string;
    href: string;
    image: ProductImage | null;
    price: string;
  }[];
  categories: { name: string; href: string }[];
  brands: { name: string; href: string }[];
}

/** Réponse de /api/sitemap : slugs et dates des pages publiques. */
export interface SitemapData {
  universes: { slug: string; updatedAt: string }[];
  products: { slug: string; updatedAt: string }[];
  categories: { slug: string; updatedAt: string }[];
  brands: { slug: string; updatedAt: string }[];
}

/** Réponse de /api/settings : ce que l'administrateur a saisi (champ vide = null). */
export interface SettingsData {
  name: string;
  /** « +21622345678 » */
  phone: string | null;
  address: string | null;
  hours: string | null;
  deliveryTimes: string | null;
  returnsPolicy: string | null;
  about: string | null;
  banner?: BannerData;
  social?: SocialData;
  shipping: {
    defaultFee: string | null;
    freeAbove: string | null;
    perGovernorate: Record<string, string>;
  };
}

/** Un produit suggéré (« Souvent achetés ensemble »). */
export interface AssociatedData {
  items: (ProductCardData & {
    /** Seulement si l'article n'a qu'une déclinaison disponible. */
    variantId: string | null;
  })[];
}

/** Une page légale : des blocs de texte brut, jamais du HTML. */
export type LegalInline = { text: string; bold?: true };
export type LegalBlock =
  | { type: 'h3'; text: string }
  | { type: 'p'; inline: LegalInline[] }
  | { type: 'ul' | 'ol'; items: LegalInline[][] }
  | { type: 'table'; head: string[]; rows: string[][] };
export interface LegalData {
  title: string;
  blocks: LegalBlock[];
}
