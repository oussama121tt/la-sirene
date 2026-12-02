import { api, upload } from './api';
import type { ImageUrls } from './images';

export interface Brand {
  id: string;
  name: string;
  slug: string;
  logoUrl: ImageUrls | null;
  isActive: boolean;
  productCount: number;
  publishedProductCount: number;
}

export interface BrandInput {
  name?: string;
  slug?: string;
  isActive?: boolean;
}

const URL_ = '/api/admin/brands';
const one = (id: string) => `${URL_}/${encodeURIComponent(id)}`;

export const brandsApi = {
  list: () => api<Brand[]>(URL_),
  create: (body: BrandInput) =>
    api<{ id: string }>(URL_, { method: 'POST', body }),
  update: (id: string, body: BrandInput) =>
    api(one(id), { method: 'PATCH', body }),
  remove: (id: string) => api(one(id), { method: 'DELETE' }),
  /** Toutes les marques, dans le nouvel ordre d'affichage. */
  reorder: (ids: string[]) =>
    api(`${URL_}/reorder`, { method: 'PATCH', body: { ids } }),
  setLogo: (id: string, file: Blob, onProgress?: (percent: number) => void) => {
    const form = new FormData();
    form.append('file', file, 'logo');
    return upload<{ logoUrl: ImageUrls }>(
      `${one(id)}/logo`,
      'PUT',
      form,
      onProgress,
    );
  },
  removeLogo: (id: string) => api(`${one(id)}/logo`, { method: 'DELETE' }),
};
