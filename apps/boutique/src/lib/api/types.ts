import type {
  ProductCardData,
  ProductImage,
} from '../../components/catalogue/types';

export interface HomeData {
  /** Photos de la bannière (400, 800, 1600 px), dans l'ordre ; peut être vide. */
  hero?: Record<'400' | '800' | '1600', string>[];
  techniques: {
    name: string;
    slug: string;
    image: Record<string, string> | null;
  }[];
  families: {
    name: string;
    slug: string;
    image: Record<string, string> | null;
  }[];
  brands: { name: string; slug: string; logo: Record<string, string> | null }[];
  newProducts: ProductCardData[];
  promotions: ProductCardData[];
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
