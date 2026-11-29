// L'adresse de la liste porte la recherche, les filtres, le tri et la page :
// un retour arrière ou un lien partagé rouvrent la même liste.
import { SORT_NAMES } from './products';

export type Sort = keyof typeof SORT_NAMES;

export interface Filters {
  search: string;
  status: string;
  family: string;
  technique: string;
  brand: string;
  /** Produits créés ou modifiés par un import. */
  importId: string;
  lowStock: boolean;
  outOfStock: boolean;
  sort: Sort;
  page: number;
}

/** Nom dans l'adresse de l'écran, et nom attendu par l'API. */
const TEXT = [
  ['search', 'q', 'search'],
  ['status', 'statut', 'status'],
  ['family', 'famille', 'familyId'],
  ['technique', 'technique', 'techniqueId'],
  ['brand', 'marque', 'brandId'],
  ['importId', 'import', 'importId'],
] as const;

export function readFilters(params: URLSearchParams): Filters {
  const sort = params.get('tri') ?? '';
  const page = Number(params.get('page'));
  return {
    search: params.get('q') ?? '',
    status: params.get('statut') ?? '',
    family: params.get('famille') ?? '',
    technique: params.get('technique') ?? '',
    brand: params.get('marque') ?? '',
    importId: params.get('import') ?? '',
    lowStock: params.get('stockBas') === '1',
    outOfStock: params.get('rupture') === '1',
    sort: Object.hasOwn(SORT_NAMES, sort) ? (sort as Sort) : 'date',
    // Bornée : une adresse trafiquée ne déclenche pas des centaines d'appels.
    page: Number.isInteger(page) && page > 1 ? Math.min(page, 40) : 1,
  };
}

export function writeFilters(filters: Filters): URLSearchParams {
  const params = new URLSearchParams();
  for (const [key, name] of TEXT) {
    if (filters[key]) {
      params.set(name, filters[key]);
    }
  }
  if (filters.lowStock) {
    params.set('stockBas', '1');
  }
  if (filters.outOfStock) {
    params.set('rupture', '1');
  }
  if (filters.sort !== 'date') {
    params.set('tri', filters.sort);
  }
  if (filters.page > 1) {
    params.set('page', String(filters.page));
  }
  return params;
}

/** Paramètres de l'API, sans la page. */
export function apiQuery(filters: Filters): string {
  const params = new URLSearchParams();
  for (const [key, , name] of TEXT) {
    if (filters[key].trim()) {
      params.set(name, filters[key].trim());
    }
  }
  if (filters.lowStock) {
    params.set('lowStock', 'true');
  }
  if (filters.outOfStock) {
    params.set('outOfStock', 'true');
  }
  params.set('sort', filters.sort);
  return params.toString();
}
