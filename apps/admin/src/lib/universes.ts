import { api, upload } from './api';
import type { ImageUrls } from './images';

export interface Universe {
  id: string;
  name: string;
  slug: string;
  intro: string | null;
  imageUrl: ImageUrls | null;
  position: number;
  isActive: boolean;
  /** Pêche : fixe, ni désactivable ni supprimable. */
  isDefault: boolean;
  categoryCount: number;
}

export interface UniverseInput {
  name?: string;
  slug?: string;
  intro?: string | null;
  isActive?: boolean;
}

const URL_ = '/api/admin/universes';
const one = (id: string) => `${URL_}/${encodeURIComponent(id)}`;

export const universesApi = {
  list: () => api<Universe[]>(URL_),
  create: (body: UniverseInput) =>
    api<{ id: string }>(URL_, { method: 'POST', body }),
  update: (id: string, body: UniverseInput) =>
    api(one(id), { method: 'PATCH', body }),
  remove: (id: string) => api(one(id), { method: 'DELETE' }),
  reorder: (ids: string[]) =>
    api(`${URL_}/reorder`, { method: 'PATCH', body: { ids } }),
  setImage: (id: string, file: Blob, onProgress?: (percent: number) => void) => {
    const form = new FormData();
    form.append('file', file, 'univers');
    return upload<{ imageUrl: ImageUrls }>(
      `${one(id)}/image`,
      'PUT',
      form,
      onProgress,
    );
  },
  removeImage: (id: string) => api(`${one(id)}/image`, { method: 'DELETE' }),
};
