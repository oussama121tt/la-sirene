import type { Metadata } from 'next';
import { ProductList } from '../../components/list/product-list';
import { loadList } from '../../lib/list-data';
import { listMetadata } from '../../lib/list-meta';
import { parseListQuery, toURLSearchParams } from '../../lib/list-query';

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const HIDDEN: ('brand' | 'promo')[] = ['promo'];

export async function generateMetadata({
  searchParams,
}: Props): Promise<Metadata> {
  return listMetadata({
    title: 'Promos',
    basePath: '/promos',
    filters: parseListQuery(toURLSearchParams(await searchParams)),
    hidden: HIDDEN,
  });
}

export default async function Page({ searchParams }: Props) {
  const filters = parseListQuery(toURLSearchParams(await searchParams));
  const data = await loadList({ kind: 'promo' }, filters, '/promos');
  return (
    <div className="space-y-4">
      <h1 className="font-display text-title font-semibold text-brand-navy">
        Promos
      </h1>
      <ProductList
        base={{ kind: 'promo' }}
        basePath="/promos"
        filters={filters}
        items={data.items}
        total={data.total}
        page={data.page}
        facets={data.facets}
        hidden={HIDDEN}
      />
    </div>
  );
}
