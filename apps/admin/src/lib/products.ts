import { api } from './api';
import type { AttributeDefinition } from './attributes';
import type { ImageUrls, ProductImage } from './images';

export type ProductStatus = 'DRAFT' | 'ACTIVE' | 'ARCHIVED';
/** Choix de l'admin, appliqué quand le stock est à 0. */
export type Availability = 'OUT_OF_STOCK' | 'INCOMING' | 'ON_ORDER';
export type StockStatus = 'OK' | 'LOW' | 'OUT';

export const STATUS_NAMES: Record<ProductStatus, string> = {
  DRAFT: 'Brouillon',
  ACTIVE: 'Publié',
  ARCHIVED: 'Archivé',
};

export const AVAILABILITY_NAMES: Record<Availability, string> = {
  OUT_OF_STOCK: 'Rupture',
  INCOMING: 'En arrivage',
  ON_ORDER: 'Sur commande',
};

export const SORT_NAMES = {
  date: 'Plus récents',
  name: 'Nom',
  price: 'Prix',
  stock: 'Stock',
} as const;

export interface ProductRow {
  id: string;
  name: string;
  status: ProductStatus;
  image: { alt: string; urls: ImageUrls } | null;
  brand: { id: string; name: string } | null;
  family: { id: string; name: string } | null;
  minPrice: string | null;
  maxPrice: string | null;
  totalStock: number;
  /** Null : brouillon sans prix, aucun badge. */
  stockStatus: StockStatus | null;
  variantCount: number;
  updatedAt: string;
}

export interface ProductPage {
  items: ProductRow[];
  total: number;
  page: number;
  pageSize: number;
}

export interface Variant {
  id: string;
  sku: string;
  ean: string | null;
  label: string;
  price: string | null;
  compareAtPrice: string | null;
  /** Absent pour les rôles autres qu'ADMIN. */
  costPrice?: string | null;
  stock: number;
  lowStockThreshold: number;
  availability: Availability;
  availabilityStatus: Availability | 'IN_STOCK';
  attributes: Record<string, unknown>;
  position: number;
  isActive: boolean;
}

export interface Product {
  id: string;
  name: string;
  slug: string;
  shortDescription: string | null;
  description: string | null;
  status: ProductStatus;
  brand: { id: string; name: string } | null;
  family: {
    id: string;
    name: string;
    parent: { id: string; name: string } | null;
  } | null;
  techniques: { id: string; name: string }[];
  attributes: Record<string, unknown>;
  definitions: {
    product: AttributeDefinition[];
    variant: AttributeDefinition[];
  };
  variants: Variant[];
  images: ProductImage[];
  updatedAt: string;
}

export interface VariantInput {
  sku?: string;
  ean?: string | null;
  price?: string | null;
  compareAtPrice?: string | null;
  costPrice?: string | null;
  lowStockThreshold?: number | string;
  availability?: Availability;
  attributes?: Record<string, unknown>;
  isActive?: boolean;
  initialStock?: number | string;
}

export interface ProductPatch {
  name?: string;
  slug?: string;
  shortDescription?: string;
  description?: string;
  brandId?: string | null;
  categoryIds?: string[];
  attributes?: Record<string, unknown>;
  defaultVariant?: VariantInput;
}

const ROOT = '/api/admin/products';
const one = (id: string) => `${ROOT}/${encodeURIComponent(id)}`;
const variant = (id: string, variantId: string) =>
  `${one(id)}/variants/${encodeURIComponent(variantId)}`;
const version = (updatedAt: string) =>
  `?updatedAt=${encodeURIComponent(updatedAt)}`;

export const productsApi = {
  list: (query: URLSearchParams) => api<ProductPage>(`${ROOT}?${query}`),
  get: (id: string) => api<Product>(one(id)),
  create: (body: {
    name: string;
    slug?: string;
    brandId?: string;
    shortDescription?: string;
    description?: string;
    categoryIds: string[];
    attributes?: Record<string, unknown>;
    variants: VariantInput[];
  }) => api<Product>(ROOT, { method: 'POST', body }),
  update: (id: string, updatedAt: string, patch: ProductPatch) =>
    api<Product>(one(id), { method: 'PATCH', body: { updatedAt, ...patch } }),
  setStatus: (id: string, updatedAt: string, status: ProductStatus) =>
    api<Product>(`${one(id)}/status`, {
      method: 'PATCH',
      body: { updatedAt, status },
    }),
  duplicate: (id: string) =>
    api<Product>(`${one(id)}/duplicate`, { method: 'POST' }),
  remove: (id: string, updatedAt: string) =>
    api(`${one(id)}${version(updatedAt)}`, { method: 'DELETE' }),
  familyPreview: (id: string, familyId: string) =>
    api<{ lost: string[]; blocked: string | null }>(
      `${one(id)}/family-preview`,
      { method: 'POST', body: { familyId } },
    ),
  addVariant: (id: string, updatedAt: string, input: VariantInput) =>
    api<Product>(`${one(id)}/variants`, {
      method: 'POST',
      body: { updatedAt, ...input },
    }),
  updateVariant: (
    id: string,
    variantId: string,
    updatedAt: string,
    input: VariantInput,
  ) =>
    api<Product>(variant(id, variantId), {
      method: 'PATCH',
      body: { updatedAt, ...input },
    }),
  removeVariant: (id: string, variantId: string, updatedAt: string) =>
    api<Product>(`${variant(id, variantId)}${version(updatedAt)}`, {
      method: 'DELETE',
    }),
  reorderVariants: (id: string, updatedAt: string, ids: string[]) =>
    api<Product>(`${one(id)}/variants/reorder`, {
      method: 'PATCH',
      body: { updatedAt, ids },
    }),
};
