// Les données d'une page de liste : la première page avec les facettes, puis
// les suivantes jusqu'à la page demandée (« ?page=3 » affiche les 3 premières).
import { notFound, redirect } from 'next/navigation';
import { CatalogError, getSearch } from './api';
import type { Facets } from './api/types';
import type { ProductCardData } from '../components/catalogue/types';
import {
  PAGE_SIZE,
  toApiParams,
  type ListBase,
  type ListFilters,
} from './list-query';

export interface ListData {
  items: ProductCardData[];
  total: number;
  facets: Facets | null;
  /** Dernière page affichée. */
  page: number;
}

/** Une adresse refusée (400) revient à la liste sans filtre. */
export async function loadList(
  base: ListBase,
  filters: ListFilters,
  basePath: string,
): Promise<ListData> {
  const ask = (page: number, facets: boolean) =>
    getSearch(toApiParams(base, filters, { page, facets })).catch(
      (error: unknown) => {
        if (error instanceof CatalogError) {
          if (error.status === 400) redirect(basePath);
          if (error.status === 404) notFound();
        }
        throw error;
      },
    );

  const first = await ask(1, true);
  const last = Math.min(
    filters.page,
    Math.max(1, Math.ceil(first.total / PAGE_SIZE)),
  );
  const rest = await Promise.all(
    Array.from({ length: last - 1 }, (_, index) => ask(index + 2, false)),
  );
  return {
    items: [first, ...rest].flatMap((result) => result.items),
    total: first.total,
    facets: first.facets ?? null,
    page: last,
  };
}
