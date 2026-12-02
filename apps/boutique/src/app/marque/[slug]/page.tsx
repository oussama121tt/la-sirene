import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Breadcrumb } from '../../../components/catalogue/Breadcrumb';
import { ProductList } from '../../../components/list/product-list';
import { getBrands } from '../../../lib/api';
import { loadList } from '../../../lib/list-data';
import { listMetadata } from '../../../lib/list-meta';
import { parseListQuery, toURLSearchParams } from '../../../lib/list-query';

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const HIDDEN: ('brand' | 'promo')[] = ['brand'];

async function findBrand(slug: string) {
  const brand = (await getBrands()).find((entry) => entry.slug === slug);
  if (!brand) {
    notFound();
  }
  return brand;
}

export async function generateMetadata({
  params,
  searchParams,
}: Props): Promise<Metadata> {
  const { slug } = await params;
  const brand = (await getBrands().catch(() => [])).find(
    (entry) => entry.slug === slug,
  );
  return listMetadata({
    title: brand?.name ?? 'Marque',
    basePath: `/marque/${slug}`,
    filters: parseListQuery(toURLSearchParams(await searchParams)),
    hidden: HIDDEN,
  });
}

export default async function Page({ params, searchParams }: Props) {
  const { slug } = await params;
  const filters = parseListQuery(toURLSearchParams(await searchParams));
  const brand = await findBrand(slug);
  const basePath = `/marque/${slug}`;
  const data = await loadList({ kind: 'brand', slug }, filters, basePath);
  return (
    <div className="space-y-4">
      <Breadcrumb
        items={[{ label: 'Accueil', href: '/' }, { label: brand.name }]}
      />
      <h1 className="font-display text-title font-semibold text-brand-navy">
        {brand.name}
      </h1>
      <ProductList
        base={{ kind: 'brand', slug }}
        basePath={basePath}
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
