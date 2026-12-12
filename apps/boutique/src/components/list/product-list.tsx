'use client';

import { Button } from '@la-sirene/ui/button';
import { cn } from '@la-sirene/ui/cn';
import { useRouter } from 'next/navigation';
import { useEffect, useState, useTransition, type ReactNode } from 'react';
import type { Facets } from '../../lib/api/types';
import {
  activeCount,
  cleared,
  frenchNumber,
  parseRange,
  SORTS,
  toApiParams,
  toQueryString,
  type ListBase,
  type ListFilters,
  type Sort,
} from '../../lib/list-query';
import { EmptyState } from '../catalogue/EmptyState';
import { FilterChip } from '../catalogue/FilterChip';
import { LoadMore } from '../catalogue/LoadMore';
import { ProductCard } from '../catalogue/ProductCard';
import { ProductGrid } from '../catalogue/ProductGrid';
import type { ProductCardData } from '../catalogue/types';
import { FilterDialog } from './filter-dialog';
import { FilterPanel } from './filter-panel';

export interface ProductListProps {
  base: ListBase;
  basePath: string;
  filters: ListFilters;
  items: ProductCardData[];
  total: number;
  /** Dernière page déjà affichée. */
  page: number;
  facets: Facets | null;
  /** Groupes que la route impose déjà. */
  hidden: ('brand' | 'promo' | 'universe')[];
  /** Remplace l'état vide quand aucun filtre n'est posé (la recherche). */
  empty?: ReactNode;
}

const plural = (count: number) => `${count} produit${count > 1 ? 's' : ''}`;
const nameOf = (
  list: { slug: string; name: string }[] | undefined,
  slug: string,
) => list?.find((entry) => entry.slug === slug)?.name ?? slug;

/** Les filtres posés, un par pastille. */
function chipsOf(
  filters: ListFilters,
  facets: Facets | null,
  hidden: string[],
  apply: (next: ListFilters) => void,
) {
  const chips: { key: string; label: string; remove: () => void }[] = [];
  const change = (patch: Partial<ListFilters>) =>
    apply({ ...filters, ...patch, page: 1 });
  for (const [group, list] of [
    ['universe', facets?.universes],
    ['subfamily', facets?.subfamilies],
    ['technique', facets?.techniques],
    ['brand', facets?.brands],
  ] as const) {
    if (group === 'brand' && hidden.includes('brand')) continue;
    if (group === 'universe' && hidden.includes('universe')) continue;
    for (const slug of filters[group]) {
      chips.push({
        key: `${group}:${slug}`,
        label: nameOf(list, slug),
        remove: () =>
          change({ [group]: filters[group].filter((entry) => entry !== slug) }),
      });
    }
  }
  const { priceMin, priceMax } = filters;
  if (priceMin || priceMax) {
    const label =
      priceMin && priceMax
        ? `Prix : ${frenchNumber(priceMin)} – ${frenchNumber(priceMax)} DT`
        : priceMin
          ? `Prix : dès ${frenchNumber(priceMin)} DT`
          : `Prix : jusqu’à ${frenchNumber(priceMax!)} DT`;
    chips.push({
      key: 'price',
      label,
      remove: () => change({ priceMin: null, priceMax: null }),
    });
  }
  if (filters.inStock) {
    chips.push({
      key: 'stock',
      label: 'En stock',
      remove: () => change({ inStock: false }),
    });
  }
  if (filters.promo && !hidden.includes('promo')) {
    chips.push({
      key: 'promo',
      label: 'Promo',
      remove: () => change({ promo: false }),
    });
  }
  for (const [key, values] of Object.entries(filters.attributes)) {
    const facet = facets?.attributes.find((entry) => entry.key === key);
    const label = facet?.label ?? key;
    const unit = facet?.unit ? ` ${facet.unit}` : '';
    const drop = (value: string) => {
      const rest = values.filter((entry) => entry !== value);
      const { [key]: _gone, ...others } = filters.attributes;
      change({ attributes: rest.length ? { ...others, [key]: rest } : others });
    };
    for (const value of values) {
      const range = parseRange(value);
      chips.push({
        key: `${key}:${value}`,
        label: range
          ? `${label} : ${frenchNumber(range.min)} – ${frenchNumber(range.max)}${unit}`
          : value === 'true'
            ? label
            : `${label} : ${value}`,
        remove: () => drop(value),
      });
    }
  }
  return chips;
}

/** La liste : barre d'outils, filtres, pastilles, grille et « Afficher plus ». */
export function ProductList({
  base,
  basePath,
  filters,
  items,
  total,
  page,
  facets,
  hidden,
  empty,
}: ProductListProps) {
  const router = useRouter();
  const [pending, start] = useTransition();
  // Une nouvelle adresse (autres filtres, autre page) oublie la suite chargée.
  const key = `${basePath}${toQueryString({ ...filters, page })}`;
  const [loaded, setLoaded] = useState({
    key,
    items: [] as ProductCardData[],
    page,
  });
  const extra = loaded.key === key ? loaded : { key, items: [], page };
  // Les cases suivent le toucher tout de suite, sans attendre le serveur.
  const [local, setLocal] = useState(filters);
  useEffect(() => setLocal(filters), [key]);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [panel, setPanel] = useState(false);
  const [draft, setDraft] = useState(filters);
  const [count, setCount] = useState<number | null>(total);

  const url = (next: ListFilters) => `${basePath}${toQueryString(next)}`;
  const apply = (next: ListFilters) =>
    start(() => router.replace(url(next), { scroll: false }));

  const shown = [...items, ...extra.items];
  const active = activeCount(filters, hidden);
  const chips = chipsOf(filters, facets, hidden, apply);
  const defaultSort: Sort = filters.q ? 'relevance' : 'newest';
  const sorts = SORTS.filter(
    (entry) => entry.value !== 'relevance' || filters.q,
  );

  const loadMore = async () => {
    setLoading(true);
    setFailed(false);
    try {
      const next = extra.page + 1;
      const response = await fetch(
        `/api/liste?${toApiParams(base, filters, { page: next, facets: false })}`,
      );
      if (!response.ok) throw new Error('liste indisponible');
      const body = (await response.json()) as { items: ProductCardData[] };
      setLoaded({ key, items: [...extra.items, ...body.items], page: next });
      window.history.replaceState(null, '', url({ ...filters, page: next }));
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  };

  // Le nombre du bouton « Voir les n produits » suit le brouillon.
  const draftKey = toQueryString({ ...draft, page: 1 });
  useEffect(() => {
    if (!panel) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const response = await fetch(
          `/api/liste?${toApiParams(base, draft, { page: 1, facets: false, limit: 1 })}`,
          { signal: controller.signal },
        );
        if (response.ok) {
          setCount(((await response.json()) as { total: number }).total);
        }
      } catch {
        // Annulé ou indisponible : on garde le dernier nombre connu.
      }
    }, 200);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [panel, draftKey]);

  const openPanel = () => {
    setDraft(filters);
    setCount(total);
    setPanel(true);
  };

  const emptyFiltered = active > 0;
  const noFilters = { ...cleared(filters), page: 1 };

  return (
    <div className="lg:grid lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-6">
      <aside aria-label="Filtres" className="hidden lg:block">
        <h2 className="mb-2 text-heading font-semibold text-brand-navy">
          Filtres
        </h2>
        <FilterPanel
          filters={local}
          facets={facets}
          hidden={hidden}
          onChange={(next) => {
            setLocal(next);
            apply(next);
          }}
        />
      </aside>

      <div className="min-w-0 space-y-4" aria-busy={pending || undefined}>
        <p role="status" className="text-stock-order">
          {plural(total)}
        </p>

        <div className="sticky top-0 z-20 flex gap-2 border-b border-line bg-white py-2">
          <Button
            variant="secondary"
            aria-haspopup="dialog"
            className="shrink-0 lg:hidden"
            onClick={openPanel}
          >
            Filtres ({active})
          </Button>
          <label className="flex min-w-0 flex-1 items-center gap-2 lg:justify-end">
            <span className="sr-only lg:not-sr-only lg:text-sm lg:text-stock-order">
              Trier par
            </span>
            <select
              value={filters.sort ?? defaultSort}
              onChange={(event) => {
                const sort = event.target.value as Sort;
                apply({
                  ...filters,
                  sort: sort === defaultSort ? null : sort,
                  page: 1,
                });
              }}
              className="min-h-11 w-full min-w-0 rounded-ui border border-ink/60 bg-white px-3 text-base text-ink lg:w-auto"
            >
              {sorts.map((entry) => (
                <option key={entry.value} value={entry.value}>
                  {entry.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        {chips.length > 0 && (
          <ul
            aria-label="Filtres actifs"
            className="flex flex-wrap items-center gap-2"
          >
            {chips.map((chip) => (
              <li key={chip.key}>
                <FilterChip label={chip.label} onRemove={chip.remove} />
              </li>
            ))}
            <li>
              <Button variant="ghost" onClick={() => apply(noFilters)}>
                Tout effacer
              </Button>
            </li>
          </ul>
        )}

        <div className={cn('transition-opacity', pending && 'opacity-60')}>
          {shown.length === 0 && !emptyFiltered && empty ? (
            empty
          ) : shown.length === 0 ? (
            <EmptyState
              title={
                emptyFiltered
                  ? 'Aucun produit ne correspond à ces filtres'
                  : 'Aucun produit pour le moment'
              }
              description={
                emptyFiltered
                  ? 'Essayez de retirer un filtre.'
                  : 'Parcourez nos autres catégories.'
              }
              action={
                emptyFiltered
                  ? { label: 'Effacer les filtres', href: url(noFilters) }
                  : { label: 'Voir toutes les catégories', href: '/categories' }
              }
            />
          ) : (
            <ProductGrid className="lg:grid-cols-3 xl:grid-cols-3">
              {shown.map((product, index) => (
                <li key={product.href}>
                  <ProductCard product={product} priority={index < 4} />
                </li>
              ))}
            </ProductGrid>
          )}
        </div>

        {failed && (
          <p role="alert" className="text-center text-brand-orange-dark">
            Impossible de charger la suite. Réessayez.
          </p>
        )}
        <LoadMore
          shown={shown.length}
          total={total}
          loading={loading}
          onClick={loadMore}
          href={url({ ...filters, page: extra.page + 1 })}
        />
      </div>

      <FilterDialog
        open={panel}
        onClose={() => setPanel(false)}
        title="Filtres"
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => setDraft({ ...cleared(draft), page: 1 })}
            >
              Effacer
            </Button>
            <Button
              fullWidth
              disabled={count === 0}
              onClick={() => {
                setPanel(false);
                apply({ ...draft, page: 1 });
              }}
            >
              {count === null
                ? 'Voir les produits'
                : count === 0
                  ? 'Aucun produit'
                  : count > 1
                    ? `Voir les ${count} produits`
                    : `Voir ${count} produit`}
            </Button>
          </>
        }
      >
        <FilterPanel
          filters={draft}
          facets={facets}
          hidden={hidden}
          onChange={setDraft}
        />
      </FilterDialog>
    </div>
  );
}
