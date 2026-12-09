import type { Metadata } from 'next';
import { EmptyState } from '../../components/catalogue/EmptyState';
import { ProductList } from '../../components/list/product-list';
import { SearchCombobox } from '../../components/search/search-combobox';
import { RememberSearch } from '../../components/search/remember-search';
import { NoResults, TechniqueLinks } from '../../components/search/search-help';
import { loadList } from '../../lib/list-data';
import { parseListQuery, toURLSearchParams } from '../../lib/list-query';
import { getMenu } from '../../lib/menu';
import { getShop } from '../../lib/shop-data';

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

// Une page de résultats n'est pas une page à référencer : « noindex,follow ».
export const metadata: Metadata = {
  title: 'Recherche',
  robots: { index: false, follow: true },
};

export default async function Page({ searchParams }: Props) {
  const filters = parseListQuery(toURLSearchParams(await searchParams));
  const [menu, shop] = await Promise.all([getMenu(), getShop()]);
  const techniques = menu?.techniques ?? [];
  const q = filters.q;

  if (!q) {
    return (
      <div className="space-y-4">
        <h1 className="font-display text-title font-semibold text-brand-navy">
          Recherche
        </h1>
        {/* À partir de 1024 px, le champ de l'en-tête suffit. */}
        <div className="lg:hidden">
          <SearchCombobox
            variant="inline"
            inputId="recherche-page"
            label="Rechercher"
            techniques={techniques}
          />
        </div>
        <EmptyState
          title="Que cherchez-vous ?"
          description="Une canne, une turlutte, un moulinet… Saisissez un mot dans le champ de recherche."
        />
        <TechniqueLinks techniques={techniques} />
      </div>
    );
  }

  const data = await loadList({ kind: 'search' }, filters, '/recherche');
  return (
    <div className="space-y-4">
      <RememberSearch query={q} />
      {/* Modifier la recherche sans remonter à l'en-tête ; à partir de
          1024 px, le champ de l'en-tête (déjà rempli) suffit. */}
      <div className="lg:hidden">
        <SearchCombobox
          key={q}
          variant="inline"
          inputId="recherche-page"
          label="Modifier la recherche"
          initialQuery={q}
          techniques={techniques}
        />
      </div>
      <h1 className="font-display text-title font-semibold wrap-anywhere text-brand-navy">
        Résultats pour « {q} » ({data.total})
      </h1>
      <ProductList
        base={{ kind: 'search' }}
        basePath="/recherche"
        filters={filters}
        items={data.items}
        total={data.total}
        page={data.page}
        facets={data.facets}
        hidden={[]}
        empty={
          <NoResults query={q} techniques={techniques} phone={shop.phone} />
        }
      />
    </div>
  );
}
