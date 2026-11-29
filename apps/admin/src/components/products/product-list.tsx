'use client';

import { Button, buttonVariants } from '@la-sirene/ui/button';
import { Input } from '@la-sirene/ui/input';
import { Sheet } from '@la-sirene/ui/sheet';
import { Skeleton } from '@la-sirene/ui/skeleton';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError } from '../../lib/api';
import { brandsApi } from '../../lib/brands';
import { categoriesApi } from '../../lib/categories';
import { errorMessage } from '../../lib/error-message';
import { mediaUrl } from '../../lib/images';
import { priceRange } from '../../lib/money';
import {
  apiQuery,
  readFilters,
  writeFilters,
  type Filters,
} from '../../lib/product-query';
import {
  productsApi,
  SORT_NAMES,
  STATUS_NAMES,
  type ProductRow,
} from '../../lib/products';
import { useIsDesktop } from '../../lib/use-media';
import { Alert } from '../alert';
import { useAdmin } from '../auth-gate';
import { CONTROL } from '../field';
import { StatusBadge, StockBadge } from './badges';
import { NewProductForm } from './new-product-form';
import {
  categoryOptions,
  ProductFilters,
  type References,
} from './product-filters';

const PAGE_SIZE = 25;
const SEARCH_DELAY_MS = 300;

interface Result {
  key: string;
  items: ProductRow[];
  total: number;
  /** Nombre de pages de 25 déjà reçues. */
  pages: number;
}

// Gardé le temps de la session : au retour d'une fiche, la liste est là tout
// de suite, puis rafraîchie une fois.
let cache: Result | null = null;

/** Les pages 1 à « pages », par paquets de 100 au maximum. */
async function fetchFirst(key: string, pages: number): Promise<Result> {
  const wanted = pages * PAGE_SIZE;
  const size = Math.min(wanted, 100);
  const items: ProductRow[] = [];
  let total = 0;
  for (let page = 1; (page - 1) * size < wanted; page++) {
    const result = await productsApi.list(
      new URLSearchParams(`${key}&pageSize=${size}&page=${page}`),
    );
    items.push(...result.items);
    total = result.total;
    if (items.length >= total) {
      break;
    }
  }
  return { key, items, total, pages };
}

function Photo({ row }: { row: ProductRow }) {
  return row.image ? (
    <img
      src={mediaUrl(row.image.urls['400'])}
      alt=""
      width={64}
      height={64}
      loading="lazy"
      className="size-16 shrink-0 rounded-ui object-cover"
    />
  ) : (
    <span
      aria-hidden="true"
      className="flex size-16 shrink-0 items-center justify-center rounded-ui border border-line bg-surface text-sm text-stock-order"
    >
      —
    </span>
  );
}

function Actions({
  row,
  busy,
  onDuplicate,
  onArchive,
}: {
  row: ProductRow;
  busy: boolean;
  onDuplicate: () => void;
  onArchive: () => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      <Link
        href={`/produits/${row.id}`}
        aria-label={`Modifier ${row.name}`}
        className={buttonVariants({ variant: 'secondary', className: 'px-2' })}
      >
        Modifier
      </Link>
      <Button
        variant="secondary"
        className="px-2"
        disabled={busy}
        aria-label={`Dupliquer ${row.name}`}
        onClick={onDuplicate}
      >
        Dupliquer
      </Button>
      {row.status === 'ACTIVE' && (
        <Button
          variant="destructive"
          className="px-2"
          disabled={busy}
          aria-label={`Archiver ${row.name}`}
          onClick={onArchive}
        >
          Archiver
        </Button>
      )}
    </div>
  );
}

export function ProductList() {
  const { role } = useAdmin();
  const canWrite = role === 'ADMIN' || role === 'CATALOG';
  const desktop = useIsDesktop();
  const router = useRouter();
  const params = useSearchParams();
  // Les champs suivent le geste tout de suite ; l'adresse, elle, ne revient
  // de Next qu'un instant plus tard.
  const [filters, setFilters] = useState(() => readFilters(params));
  const key = apiQuery(filters);
  const { page } = filters;

  const [result, setResult] = useState<Result | null>(
    cache?.key === key ? cache : null,
  );
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [references, setReferences] = useState<References | null>(null);
  const [panel, setPanel] = useState(false);
  const [creating, setCreating] = useState(false);
  const [archived, setArchived] = useState<ProductRow | null>(null);
  const [busy, setBusy] = useState(false);
  const [reload, setReload] = useState(0);
  const [search, setSearch] = useState(filters.search);
  /** Dernière recherche connue de l'adresse. */
  const applied = useRef(filters.search);
  const sequence = useRef(0);
  const shown = useRef<{ result: Result; reload: number } | null>(null);

  /** Change l'adresse sans recharger la page ; la liste suit l'adresse. */
  const update = useCallback((patch: Partial<Filters>) => {
    const current = readFilters(new URLSearchParams(window.location.search));
    const next = { ...current, page: 1, ...patch };
    const query = writeFilters(next).toString();
    applied.current = next.search;
    setFilters(next);
    window.history.replaceState(
      null,
      '',
      query ? `/produits?${query}` : '/produits',
    );
  }, []);

  // Adresse changée ailleurs (menu, retour) : les champs la reprennent, sans
  // écraser ce qui est en cours de frappe.
  useEffect(() => {
    const next = readFilters(params);
    setFilters(next);
    if (next.search !== applied.current) {
      applied.current = next.search;
      setSearch(next.search);
    }
  }, [params]);

  // La recherche part 300 ms après la dernière frappe.
  useEffect(() => {
    if (search === filters.search) {
      return;
    }
    const timer = setTimeout(() => update({ search }), SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [search, filters.search, update]);

  useEffect(() => {
    const request = ++sequence.current;
    const known = shown.current;
    const same = known?.result.key === key && known.reload === reload;
    if (same && known.result.pages >= page) {
      return;
    }
    setError(null);
    setLoading(true);
    const next = same
      ? // « Afficher plus » : seulement la page suivante.
        productsApi
          .list(
            new URLSearchParams(`${key}&pageSize=${PAGE_SIZE}&page=${page}`),
          )
          .then((more) => ({
            key,
            items: [...known.result.items, ...more.items],
            total: more.total,
            pages: page,
          }))
      : fetchFirst(key, page);
    next.then(
      (value) => {
        if (request === sequence.current) {
          shown.current = { result: value, reload };
          cache = value;
          setResult(value);
          setLoading(false);
        }
      },
      (cause: unknown) => {
        if (request === sequence.current) {
          setError(errorMessage(cause));
          setLoading(false);
        }
      },
    );
  }, [key, page, reload]);

  // Noms des familles, techniques et marques : seulement quand on en a besoin.
  const filtered = Boolean(
    filters.family || filters.technique || filters.brand,
  );
  const wantsReferences = desktop || panel || filtered;
  useEffect(() => {
    if (wantsReferences && !references) {
      Promise.all([categoriesApi.list(), brandsApi.list()]).then(
        ([categories, brands]) => setReferences({ categories, brands }),
        (cause: unknown) => setError(errorMessage(cause)),
      );
    }
  }, [wantsReferences, references]);

  async function act(action: () => Promise<unknown>) {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (cause) {
      setError(
        cause instanceof ApiError && cause.kind === 'invalid'
          ? cause.message
          : errorMessage(cause),
      );
    }
    setBusy(false);
  }

  const duplicate = (row: ProductRow) =>
    act(async () => {
      const copy = await productsApi.duplicate(row.id);
      router.push(`/produits/${copy.id}`);
    });

  const archive = (row: ProductRow) =>
    act(async () => {
      setArchived(null);
      try {
        await productsApi.setStatus(row.id, row.updatedAt, 'ARCHIVED');
      } finally {
        setReload((value) => value + 1);
      }
    });

  const nameOf = (
    list: { id: string; name: string }[] | undefined,
    id: string,
  ) => list?.find((entry) => entry.id === id)?.name ?? '…';
  const categories = references?.categories ?? [];
  const chips: [string, Partial<Filters>][] = [];
  if (filters.status) {
    const status = filters.status as keyof typeof STATUS_NAMES;
    chips.push([`Statut : ${STATUS_NAMES[status] ?? status}`, { status: '' }]);
  }
  if (filters.family) {
    chips.push([
      `Famille : ${nameOf(categoryOptions(categories, 'FAMILY'), filters.family)}`,
      { family: '' },
    ]);
  }
  if (filters.technique) {
    chips.push([
      `Technique : ${nameOf(categoryOptions(categories, 'TECHNIQUE'), filters.technique)}`,
      { technique: '' },
    ]);
  }
  if (filters.brand) {
    chips.push([
      `Marque : ${nameOf(references?.brands, filters.brand)}`,
      { brand: '' },
    ]);
  }
  if (filters.importId) {
    chips.push(['Produits d’un import', { importId: '' }]);
  }
  if (filters.lowStock) {
    chips.push(['Stock bas', { lowStock: false }]);
  }
  if (filters.outOfStock) {
    chips.push(['Rupture', { outOfStock: false }]);
  }

  const clear = () => {
    setSearch('');
    update({
      search: '',
      status: '',
      family: '',
      technique: '',
      brand: '',
      importId: '',
      lowStock: false,
      outOfStock: false,
    });
  };

  const current = result?.key === key ? result : null;
  const actions = (row: ProductRow) =>
    canWrite && (
      <Actions
        row={row}
        busy={busy}
        onDuplicate={() => void duplicate(row)}
        onArchive={() => setArchived(row)}
      />
    );
  const title = (row: ProductRow) => (
    <Link
      href={`/produits/${row.id}`}
      className="flex min-h-11 items-center font-semibold text-brand-navy underline-offset-2 hover:underline"
    >
      {row.name}
    </Link>
  );

  return (
    <div data-wide className="space-y-3">
      <h1 className="text-title font-semibold">Produits</h1>
      {canWrite && (
        <Button
          fullWidth
          className="lg:w-auto"
          onClick={() => setCreating(true)}
        >
          Nouveau produit
        </Button>
      )}

      <div className="space-y-1">
        <label htmlFor="product-search" className="block font-semibold">
          Rechercher (nom, SKU, code-barres)
        </label>
        <div className="flex gap-2">
          <Input
            id="product-search"
            type="search"
            value={search}
            maxLength={100}
            className="min-w-0 flex-1"
            onChange={(event) => setSearch(event.target.value)}
          />
          {search && (
            <Button
              variant="secondary"
              className="shrink-0"
              aria-label="Effacer la recherche"
              onClick={() => {
                setSearch('');
                update({ search: '' });
              }}
            >
              <span aria-hidden="true">×</span>
            </Button>
          )}
        </div>
      </div>

      {desktop ? (
        <ProductFilters
          filters={filters}
          onChange={update}
          references={references}
        />
      ) : (
        <Button variant="secondary" fullWidth onClick={() => setPanel(true)}>
          {chips.length ? `Filtres (${chips.length})` : 'Filtres'}
        </Button>
      )}

      <label className="flex items-center gap-2">
        <span className="shrink-0 font-semibold">Trier par</span>
        <select
          className={`${CONTROL} lg:w-60`}
          value={filters.sort}
          onChange={(event) =>
            update({ sort: event.target.value as Filters['sort'] })
          }
        >
          {Object.entries(SORT_NAMES).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </label>

      {chips.length > 0 && (
        <ul aria-label="Filtres actifs" className="flex flex-wrap gap-2">
          {chips.map(([label, patch]) => (
            <li key={label}>
              <Button
                variant="secondary"
                className="rounded-full px-3 text-sm"
                aria-label={`Retirer le filtre ${label}`}
                onClick={() => update(patch)}
              >
                {label} <span aria-hidden="true">×</span>
              </Button>
            </li>
          ))}
        </ul>
      )}

      {error && <Alert>{error}</Alert>}
      {current && (
        <p role="status">
          {current.total} produit{current.total > 1 ? 's' : ''}
        </p>
      )}
      {!current && !error && (
        <div role="status" className="space-y-3">
          <span className="sr-only">Chargement…</span>
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
        </div>
      )}
      {current?.total === 0 && (
        <div className="space-y-2 text-center">
          <p>Aucun produit ne correspond.</p>
          {(chips.length > 0 || filters.search) && (
            <Button variant="secondary" onClick={clear}>
              Effacer les filtres
            </Button>
          )}
        </div>
      )}

      {current && current.items.length > 0 && !desktop && (
        <ul aria-label="Produits" className="grid gap-2 md:grid-cols-2">
          {current.items.map((row) => (
            <li
              key={row.id}
              aria-label={row.name}
              className="min-w-0 space-y-2 rounded-ui border border-line bg-white p-3"
            >
              <div className="flex gap-3">
                <Photo row={row} />
                <div className="min-w-0">
                  {title(row)}
                  {row.brand && (
                    <p className="text-sm text-stock-order">{row.brand.name}</p>
                  )}
                  <p>{priceRange(row.minPrice, row.maxPrice)}</p>
                </div>
              </div>
              <p className="flex flex-wrap gap-2">
                <StatusBadge status={row.status} />
                <StockBadge status={row.stockStatus} />
              </p>
              {actions(row)}
            </li>
          ))}
        </ul>
      )}

      {current && current.items.length > 0 && desktop && (
        <table className="w-full border-collapse rounded-ui bg-white text-left [&_th]:whitespace-nowrap">
          <thead>
            <tr className="border-b border-line">
              <th className="p-2">Produit</th>
              <th className="p-2">Prix</th>
              <th className="p-2">Statut</th>
              <th className="p-2">Stock</th>
              {canWrite && <th className="p-2">Actions</th>}
            </tr>
          </thead>
          <tbody>
            {current.items.map((row) => (
              <tr
                key={row.id}
                aria-label={row.name}
                className="border-b border-line align-top"
              >
                <td className="p-2">
                  <div className="flex gap-2">
                    <Photo row={row} />
                    <div className="min-w-0">
                      {title(row)}
                      <p className="text-sm text-stock-order">
                        {row.brand?.name}
                      </p>
                    </div>
                  </div>
                </td>
                <td className="p-2">
                  {priceRange(row.minPrice, row.maxPrice)}
                </td>
                <td className="p-2">
                  <StatusBadge status={row.status} />
                </td>
                <td className="p-2">
                  <StockBadge status={row.stockStatus} />
                </td>
                {canWrite && <td className="p-2">{actions(row)}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {current && current.items.length < current.total && (
        <Button
          variant="secondary"
          fullWidth
          loading={loading}
          onClick={() => update({ page: current.pages + 1 })}
        >
          Afficher plus
        </Button>
      )}

      <Sheet open={panel} onClose={() => setPanel(false)} title="Filtres">
        <ProductFilters
          filters={filters}
          onChange={update}
          references={references}
        />
        <Button fullWidth onClick={() => setPanel(false)}>
          Voir les résultats
        </Button>
      </Sheet>
      <Sheet
        open={creating}
        onClose={() => setCreating(false)}
        title="Nouveau produit"
      >
        {creating && (
          <NewProductForm onCreated={(id) => router.push(`/produits/${id}`)} />
        )}
      </Sheet>
      <Sheet
        open={archived !== null}
        onClose={() => setArchived(null)}
        title="Archiver le produit"
      >
        {archived && (
          <div className="space-y-3">
            <p>
              « {archived.name} » ne sera plus en vente. Vous pourrez le
              remettre en brouillon.
            </p>
            <Button fullWidth onClick={() => void archive(archived)}>
              Confirmer l’archivage
            </Button>
            <Button
              variant="secondary"
              fullWidth
              onClick={() => setArchived(null)}
            >
              Annuler
            </Button>
          </div>
        )}
      </Sheet>
    </div>
  );
}
