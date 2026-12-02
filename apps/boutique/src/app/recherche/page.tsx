import type { Metadata } from 'next';
import { EmptyState } from '../../components/catalogue/EmptyState';
import { SearchBox } from '../../components/home/home-sections';
import { ProductResults } from '../../components/product-results';
import { getSearch } from '../../lib/api';

export const metadata: Metadata = { title: 'Recherche' };

const SORTS = ['newest', 'price_asc', 'price_desc', 'name'];

const first = (value: string | string[] | undefined) =>
  Array.isArray(value) ? value[0] : value;

// Version simple : la recherche complète (filtres, suggestions) viendra plus
// tard. Seuls des paramètres connus sont transmis à l'API.
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const q = first(params.q)?.trim().slice(0, 100) ?? '';
  const sort = first(params.sort);
  const query = new URLSearchParams({ limit: '24' });
  if (q) {
    query.set('q', q);
  }
  if (sort && SORTS.includes(sort)) {
    query.set('sort', sort);
  }
  const result = q || sort ? await getSearch(query) : null;

  return (
    <div className="space-y-4">
      <h1 className="font-display text-title font-semibold text-brand-navy">
        Recherche
      </h1>
      <SearchBox />
      {result ? (
        <ProductResults
          items={result.items}
          total={result.total}
          empty={{
            title: q ? `Aucun résultat pour « ${q} »` : 'Aucun produit',
            description: 'Vérifiez l’orthographe ou parcourez nos catégories.',
          }}
        />
      ) : (
        <EmptyState
          title="Que cherchez-vous ?"
          description="Une canne, une turlutte, un moulinet…"
          action={{ label: 'Voir toutes les catégories', href: '/categories' }}
        />
      )}
    </div>
  );
}
