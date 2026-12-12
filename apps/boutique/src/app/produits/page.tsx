import type { Metadata } from 'next';
import { Breadcrumb } from '../../components/catalogue/Breadcrumb';
import { ProductList } from '../../components/list/product-list';
import { loadList } from '../../lib/list-data';
import { listMetadata } from '../../lib/list-meta';
import { parseListQuery, toURLSearchParams } from '../../lib/list-query';

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

/** Tous les produits publiés, avec les filtres et le tri de toutes les listes. */
export async function generateMetadata({
  searchParams,
}: Props): Promise<Metadata> {
  return listMetadata({
    title: 'Tous nos produits',
    description:
      'Tout le catalogue La Sirène : pêche, camping et plongée. Livraison partout en Tunisie, paiement à la livraison.',
    basePath: '/produits',
    filters: parseListQuery(toURLSearchParams(await searchParams)),
    hidden: [],
  });
}

export default async function Page({ searchParams }: Props) {
  const filters = parseListQuery(toURLSearchParams(await searchParams));
  const data = await loadList({ kind: 'search' }, filters, '/produits');
  return (
    <div className="space-y-4">
      <Breadcrumb
        items={[
          { label: 'Accueil', href: '/' },
          { label: 'Tous nos produits' },
        ]}
      />
      <h1 className="font-display text-title font-semibold text-brand-navy">
        Tous nos produits
      </h1>
      <ProductList
        base={{ kind: 'search' }}
        basePath="/produits"
        filters={filters}
        items={data.items}
        total={data.total}
        page={data.page}
        facets={data.facets}
        hidden={[]}
      />
    </div>
  );
}
