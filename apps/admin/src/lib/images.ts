import { api, upload } from './api';

/** URL des trois formats, par largeur maximale. */
export type ImageUrls = Record<'400' | '800' | '1600', string>;

export interface ProductImage {
  id: string;
  alt: string;
  position: number;
  width: number;
  height: number;
  urls: ImageUrls;
}

export const MAX_PRODUCT_IMAGES = 10;

/**
 * Les chemins relatifs (/media/…) sont relayés vers l'API par l'admin
 * (next.config.ts) : ils s'utilisent tels quels.
 */
export function mediaUrl(path: string): string {
  return path;
}

function form(field: string, files: Blob[]): FormData {
  const data = new FormData();
  // Nom neutre : l'API ne l'utilise jamais.
  files.forEach((file) => data.append(field, file, 'photo'));
  return data;
}

type OnProgress = (percent: number) => void;

const category = (id: string) =>
  `/api/admin/categories/${encodeURIComponent(id)}/image`;

export const categoryImageApi = {
  set: (id: string, file: Blob, onProgress?: OnProgress) =>
    upload<{ imageUrl: ImageUrls }>(
      category(id),
      'PUT',
      form('file', [file]),
      onProgress,
    ),
  remove: (id: string) => api(category(id), { method: 'DELETE' }),
};

const product = (id: string) =>
  `/api/admin/products/${encodeURIComponent(id)}/images`;

export const productImagesApi = {
  list: (id: string) => api<ProductImage[]>(product(id)),
  add: (id: string, files: Blob[], onProgress?: OnProgress) =>
    upload<ProductImage[]>(
      product(id),
      'POST',
      form('files', files),
      onProgress,
    ),
  reorder: (id: string, ids: string[]) =>
    api(`${product(id)}/reorder`, { method: 'PATCH', body: { ids } }),
  setAlt: (id: string, imageId: string, alt: string) =>
    api(`${product(id)}/${encodeURIComponent(imageId)}`, {
      method: 'PATCH',
      body: { alt },
    }),
  remove: (id: string, imageId: string) =>
    api(`${product(id)}/${encodeURIComponent(imageId)}`, { method: 'DELETE' }),
};

/** Un emplacement de la bannière de l'accueil (1 à 3). */
export interface HeroSlot {
  slot: 1 | 2 | 3;
  imageUrl: ImageUrls | null;
}

const hero = (slot: number) => `/api/admin/settings/hero/${slot}`;

export const heroImagesApi = {
  list: () => api<HeroSlot[]>('/api/admin/settings/hero'),
  set: (slot: number, file: Blob, onProgress?: OnProgress) =>
    upload<{ imageUrl: ImageUrls }>(
      hero(slot),
      'PUT',
      form('file', [file]),
      onProgress,
    ),
  remove: (slot: number) => api(hero(slot), { method: 'DELETE' }),
};
