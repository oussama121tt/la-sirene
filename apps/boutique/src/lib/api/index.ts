import type {
  BrandsData,
  CategoryData,
  CategoriesData,
  HomeData,
  LegalData,
  ProductData,
  ProductsData,
  AssociatedData,
  SearchData,
  SettingsData,
  SitemapData,
  UniverseData,
} from './types';
import { withSameOriginMedia } from '../media';

if (typeof window !== 'undefined') {
  throw new Error('Les données du catalogue sont réservées au serveur.');
}

/** Le catalogue a répondu par une erreur ; une page 404 devient « introuvable ». */
export class CatalogError extends Error {
  constructor(readonly status: number) {
    super(`Le catalogue a répondu avec une erreur (${status}).`);
  }
}

/** Lue à la demande : la compilation n'a pas besoin de l'API. */
function apiBase() {
  const base = process.env.API_INTERNAL_URL;
  if (!base)
    throw new Error(
      'API_INTERNAL_URL manquante dans la configuration serveur de la boutique.',
    );
  return base;
}

async function api<T>(path: string, tags: string[]): Promise<T> {
  const base = apiBase();
  let response: Response;
  try {
    response = await fetch(new URL(path, base), {
      signal: AbortSignal.timeout(5000),
      next: { revalidate: 300, tags: ['catalogue', ...tags] },
    });
  } catch {
    throw new Error(
      'La boutique ne parvient pas à joindre le catalogue. Réessayez dans quelques instants.',
    );
  }
  if (!response.ok) throw new CatalogError(response.status);
  // Les images passent par la boutique (même adresse que la page).
  return withSameOriginMedia((await response.json()) as T);
}
// L'accueil porte la bannière et les réseaux sociaux : il suit les réglages.
export const getHome = () => api<HomeData>('/api/home', ['settings']);
export const getUniverses = () => api<UniverseData[]>('/api/universes', []);
export const getUniverse = (slug: string) =>
  api<UniverseData>(`/api/universes/${encodeURIComponent(slug)}`, []);
export const getCategories = () => api<CategoriesData>('/api/categories', []);
export const getCategory = (slug: string) =>
  api<CategoryData>(`/api/categories/${encodeURIComponent(slug)}`, [
    `category:${slug}`,
  ]);
export const getProducts = (query: URLSearchParams | string = '') =>
  api<ProductsData>(`/api/products${query ? `?${query.toString()}` : ''}`, []);
export const getProduct = (slug: string) =>
  api<ProductData>(`/api/products/${encodeURIComponent(slug)}`, [
    `product:${slug}`,
  ]);

export const getBrands = () => api<BrandsData>('/api/brands', []);
export const getSearch = (query: URLSearchParams | string = '') =>
  api<SearchData>(`/api/search${query ? `?${query.toString()}` : ''}`, []);

export const getSitemap = () => api<SitemapData>('/api/sitemap', []);

/** Réglages de la boutique : rafraîchis dès que l'administrateur les modifie. */
export const getSettings = () =>
  api<SettingsData>('/api/settings', ['settings']);

/** « Souvent achetés ensemble » pour la fiche d'un produit. */
export const getAssociated = (slug: string, limit = 4) =>
  api<AssociatedData>(
    `/api/associated?slugs=${encodeURIComponent(slug)}&limit=${limit}`,
    ['catalogue'],
  );

/** Pages légales (CGV, mentions, confidentialité, cookies) : rafraîchies avec les réglages. */
export const getLegal = (page: string) =>
  api<LegalData>(`/api/legal/${encodeURIComponent(page)}`, ['settings']);
