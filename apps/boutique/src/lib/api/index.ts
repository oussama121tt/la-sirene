import type { CategoryData, CategoriesData, HomeData, ProductData, ProductsData } from './types';

if (typeof window !== 'undefined') {
  throw new Error('Les données du catalogue sont réservées au serveur.');
}

const base = process.env.API_INTERNAL_URL;
if (!base) throw new Error('API_INTERNAL_URL manquante dans la configuration serveur de la boutique.');

async function api<T>(path: string, tags: string[]): Promise<T> {
  let response: Response;
  try {
    response = await fetch(new URL(path, base), { signal: AbortSignal.timeout(5000), next: { revalidate: 300, tags: ['catalogue', ...tags] } });
  } catch {
    throw new Error('La boutique ne parvient pas à joindre le catalogue. Réessayez dans quelques instants.');
  }
  if (!response.ok) throw new Error(`Le catalogue a répondu avec une erreur (${response.status}).`);
  return response.json() as Promise<T>;
}
export const getHome = () => api<HomeData>('/api/home', []);
export const getCategories = () => api<CategoriesData>('/api/categories', []);
export const getCategory = (slug: string) => api<CategoryData>(`/api/categories/${encodeURIComponent(slug)}`, [`category:${slug}`]);
export const getProducts = (query: URLSearchParams | string = '') => api<ProductsData>(`/api/products${query ? `?${query.toString()}` : ''}`, []);
export const getProduct = (slug: string) => api<ProductData>(`/api/products/${encodeURIComponent(slug)}`, [`product:${slug}`]);
