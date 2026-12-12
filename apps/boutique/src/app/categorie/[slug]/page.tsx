import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Breadcrumb } from '../../../components/catalogue/Breadcrumb';
import { CategoryImage } from '../../../components/category-image';
import { ExpandableText } from '../../../components/list/expandable-text';
import { JsonLd } from '../../../components/json-ld';
import { ProductList } from '../../../components/list/product-list';
import { CatalogError, getCategory } from '../../../lib/api';
import { loadList } from '../../../lib/list-data';
import { breadcrumbJsonLd } from '../../../lib/json-ld';
import { listMetadata } from '../../../lib/list-meta';
import { parseListQuery, toURLSearchParams } from '../../../lib/list-query';

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

/** Une catégorie inconnue est une page introuvable, pas une panne. */
const orNotFound = (error: unknown): never => {
  if (error instanceof CatalogError && error.status === 404) {
    notFound();
  }
  throw error;
};

export async function generateMetadata({
  params,
  searchParams,
}: Props): Promise<Metadata> {
  const { slug } = await params;
  const category = await getCategory(slug).catch(() => null);
  return listMetadata({
    title: category?.name ?? 'Catégorie',
    description: category?.intro ?? undefined,
    basePath: `/categorie/${slug}`,
    filters: parseListQuery(toURLSearchParams(await searchParams)),
    hidden: [],
    image: category?.image?.['1600']
      ? { url: category.image['1600'], alt: category.name }
      : undefined,
  });
}

export default async function Page({ params, searchParams }: Props) {
  const { slug } = await params;
  const filters = parseListQuery(toURLSearchParams(await searchParams));
  const basePath = `/categorie/${slug}`;
  // La vérification précède tout rendu : une catégorie inconnue répond 404.
  const category = await getCategory(slug).catch(orNotFound);
  const data = await loadList({ kind: 'category', slug }, filters, basePath);

  return (
    <div className="space-y-4">
      <JsonLd
        data={breadcrumbJsonLd([
          { name: 'Accueil', path: '/' },
          ...(category.universe
            ? [
                {
                  name: category.universe.name,
                  path: `/univers/${category.universe.slug}`,
                },
              ]
            : [{ name: 'Catégories', path: '/categories' }]),
          ...category.breadcrumbs.slice(0, -1).map((entry) => ({
            name: entry.name,
            path: `/categorie/${entry.slug}`,
          })),
          { name: category.name, path: basePath },
        ])}
      />
      <Breadcrumb
        items={[
          { label: 'Accueil', href: '/' },
          ...(category.universe
            ? [
                {
                  label: category.universe.name,
                  href: `/univers/${category.universe.slug}`,
                },
              ]
            : [{ label: 'Catégories', href: '/categories' }]),
          ...category.breadcrumbs.slice(0, -1).map((entry) => ({
            label: entry.name,
            href: `/categorie/${entry.slug}`,
          })),
          { label: category.name },
        ]}
      />
      <h1 className="font-display text-title font-semibold text-brand-navy">
        {category.name}
      </h1>
      {category.intro && <ExpandableText text={category.intro} />}
      {category.children.length > 0 && (
        <ul
          aria-label="Sous-catégories"
          className="flex gap-3 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {category.children.map((child) => (
            <li key={child.slug} className="shrink-0">
              <Link
                prefetch={false}
                href={`/categorie/${child.slug}`}
                className="flex min-h-11 items-center gap-2 rounded-ui border border-line bg-white p-2 pr-3 font-semibold whitespace-nowrap text-brand-navy hover:shadow-md focus-visible:ring-2 focus-visible:ring-brand-teal"
              >
                <CategoryImage
                  image={child.image}
                  name={child.name}
                  className="size-9 p-[2px]"
                />
                {child.name}
              </Link>
            </li>
          ))}
        </ul>
      )}
      <ProductList
        base={{ kind: 'category', slug }}
        basePath={basePath}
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
