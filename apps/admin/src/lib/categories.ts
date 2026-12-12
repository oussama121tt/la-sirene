import { api } from './api';
import type { AttributeInput } from './attributes';
import type { ImageUrls } from './images';

export type CategoryType = 'TECHNIQUE' | 'FAMILY';

export const TYPE_LABELS: Record<CategoryType, string> = {
  TECHNIQUE: 'Techniques',
  FAMILY: 'Familles',
};

export const TYPES = Object.keys(TYPE_LABELS) as CategoryType[];

export interface Category {
  id: string;
  type: CategoryType;
  parentId: string | null;
  /** Univers (familles et techniques de premier niveau). */
  universeId: string | null;
  name: string;
  slug: string;
  intro: string | null;
  imageUrl: ImageUrls | null;
  position: number;
  isActive: boolean;
  productCount: number;
  publishedProductCount: number;
  children: Category[];
}

export interface CategoryInput {
  name?: string;
  slug?: string;
  type?: CategoryType;
  parentId?: string | null;
  universeId?: string | null;
  intro?: string | null;
  isActive?: boolean;
  /** À la création d'une famille : créées avec elle, d'un coup. */
  attributes?: AttributeInput[];
}

const URL = '/api/admin/categories';

export const categoriesApi = {
  list: () => api<Category[]>(URL),
  create: (body: CategoryInput) =>
    api<{ id: string }>(URL, { method: 'POST', body }),
  update: (id: string, body: CategoryInput) =>
    api(`${URL}/${encodeURIComponent(id)}`, { method: 'PATCH', body }),
  remove: (id: string) =>
    api(`${URL}/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  reorder: (ids: string[]) =>
    api(`${URL}/reorder`, { method: 'PATCH', body: { ids } }),
};
