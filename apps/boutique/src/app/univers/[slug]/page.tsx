import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Breadcrumb } from '../../../components/catalogue/Breadcrumb';
import { ProductImagePlaceholder } from '../../../components/catalogue/ProductCard';
import { CategoryImage } from '../../../components/category-image';
import { ExpandableText } from '../../../components/list/expandable-text';
import { JsonLd } from '../../../components/json-ld';
import { ProductList } from '../../../components/list/product-list';
import { CatalogError, getUniverse } from '../../../lib/api';
import { breadcrumbJsonLd } from '../../../lib/json-ld';
import { loadList } from '../../../lib/list-data';
import { listMetadata } from '../../../lib/list-meta';
import { parseListQuery, toURLSearchParams } from '../../../lib/list-query';

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

/** Le filtre « univers » est imposé par la page. */
const HIDDEN: ('brand' | 'promo' | 'universe')[] = ['universe'];

const LINK =
  'rounded-ui focus-visible:ring-2 focus-visible:ring-brand-teal focus-visible:ring-offset-2';

/** Un univers inconnu ou masqué est une page introuvable, pas une panne. */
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
  const universe = await getUniverse(slug).catch(() => null);
  return listMetadata({
    title: universe?.name ?? 'Univers',
    description:
      universe?.intro ??
      (universe
        ? `${universe.name} chez La Sirène : livraison partout en Tunisie, paiement à la livraison.`
        : undefined),
    basePath: `/univers/${slug}`,
    filters: parseListQuery(toURLSearchParams(await searchParams)),
    hidden: HIDDEN,
    image: universe?.image?.['1600']
      ? { url: universe.image['1600'], alt: universe.name }
      : undefined,
  });
}

export default async function Page({ params, searchParams }: Props) {
  const { slug } = await params;
  const filters = parseListQuery(toURLSearchParams(await searchParams));
  const basePath = `/univers/${slug}`;
  // La vérification précède tout rendu : un univers inconnu répond 404.
  const universe = await getUniverse(slug).catch(orNotFound);
  const base = { kind: 'universe', slug } as const;
  const data = await loadList(base, filters, basePath);

  return (
    <div className="space-y-6">
      <JsonLd
        data={breadcrumbJsonLd([
          { name: 'Accueil', path: '/' },
          { name: universe.name, path: basePath },
        ])}
      />
      <Breadcrumb
        items={[{ label: 'Accueil', href: '/' }, { label: universe.name }]}
      />
      <h1 className="font-display text-title font-semibold text-brand-navy">
        {universe.name}
      </h1>
      {universe.intro && <ExpandableText text={universe.intro} />}

      {universe.families.length > 0 && (
        <section aria-label={`Familles ${universe.name}`} className="space-y-3">
          <h2 className="font-display text-heading font-semibold text-brand-navy">
            Familles
          </h2>
          <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-5">
            {universe.families.map((family) => (
              <li key={family.slug}>
                <Link
                  prefetch={false}
                  href={`/categorie/${family.slug}`}
                  className={`${LINK} group flex h-full flex-col overflow-hidden border border-line bg-white hover:shadow-md`}
                >
                  <span className="relative block aspect-square w-full overflow-hidden bg-surface">
                    {family.image?.['400'] ? (
                      <img
                        src={family.image['400']}
                        srcSet={`${family.image['400']} 400w, ${family.image['800']} 800w`}
                        sizes="(min-width: 1024px) 22vw, 46vw"
                        alt=""
                        width={400}
                        height={400}
                        loading="lazy"
                        decoding="async"
                        className="size-full object-cover"
                      />
                    ) : (
                      <ProductImagePlaceholder />
                    )}
                  </span>
                  <span className="p-3">
                    <span
                      data-name
                      className="block font-semibold wrap-anywhere text-brand-navy"
                    >
                      {family.name}
                    </span>
                    <span className="block text-sm text-stock-order">
                      {family.productCount} produit
                      {family.productCount > 1 ? 's' : ''}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {universe.techniques.length > 0 && (
        <section aria-label="Techniques" className="space-y-3">
          <h2 className="font-display text-heading font-semibold text-brand-navy">
            Techniques
          </h2>
          <ul className="flex gap-3 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {universe.techniques.map((technique) => (
              <li key={technique.slug} className="shrink-0">
                <Link
                  prefetch={false}
                  href={`/categorie/${technique.slug}`}
                  className={`${LINK} flex min-h-11 items-center gap-2 border border-line bg-white p-2 pr-3 font-semibold whitespace-nowrap text-brand-navy hover:shadow-md`}
                >
                  <CategoryImage
                    image={technique.image}
                    name={technique.name}
                    className="size-9 p-[2px]"
                  />
                  {technique.name}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-label={`Produits ${universe.name}`} className="space-y-3">
        <h2 className="font-display text-heading font-semibold text-brand-navy">
          Tous les produits
        </h2>
        <ProductList
          base={base}
          basePath={basePath}
          filters={filters}
          items={data.items}
          total={data.total}
          page={data.page}
          facets={data.facets}
          hidden={HIDDEN}
        />
      </section>
    </div>
  );
}
