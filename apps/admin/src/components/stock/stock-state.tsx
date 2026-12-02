'use client';

// Onglet « État du stock ».
import { Button } from '@la-sirene/ui/button';
import { cn } from '@la-sirene/ui/cn';
import { Input } from '@la-sirene/ui/input';
import { Skeleton } from '@la-sirene/ui/skeleton';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Brand } from '../../lib/brands';
import { brandsApi } from '../../lib/brands';
import { categoriesApi, type Category } from '../../lib/categories';
import { errorMessage } from '../../lib/error-message';
import { mediaUrl } from '../../lib/images';
import { formatMillimes } from '../../lib/money';
import { stockApi, variantName, type StockItem } from '../../lib/stock';
import { useIsDesktop } from '../../lib/use-media';
import { Alert } from '../alert';
import { CONTROL } from '../field';
import { StockBadge } from '../products/badges';
import { categoryOptions } from '../products/product-filters';
import { AdjustSheet, type AdjustTarget } from './adjust-sheet';

const PAGE_SIZE = 25;

function Photo({ item }: { item: StockItem }) {
  return item.image ? (
    <img
      src={mediaUrl(item.image.urls['400'])}
      alt=""
      width={56}
      height={56}
      loading="lazy"
      className="size-14 shrink-0 rounded-ui object-cover"
    />
  ) : (
    <span
      aria-hidden="true"
      className="flex size-14 shrink-0 items-center justify-center rounded-ui border border-line bg-surface text-stock-order"
    >
      —
    </span>
  );
}

export function StockState({
  canOperate,
  admin,
  /** Change après une opération faite ailleurs : la liste est relue. */
  version,
  /** Une alerte de stock : la variante est mise en évidence et corrigeable. */
  focusId = null,
}: {
  canOperate: boolean;
  admin: boolean;
  version: number;
  focusId?: string | null;
}) {
  const desktop = useIsDesktop();
  const [search, setSearch] = useState('');
  const [applied, setApplied] = useState('');
  const [lowStock, setLow] = useState(false);
  const [outOfStock, setOut] = useState(false);
  const [familyId, setFamily] = useState('');
  const [brandId, setBrand] = useState('');
  const [pages, setPages] = useState(1);
  const [items, setItems] = useState<StockItem[] | null>(null);
  const [total, setTotal] = useState(0);
  const [value, setValue] = useState<string | null>(null);
  const [references, setReferences] = useState<{
    categories: Category[];
    brands: Brand[];
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [target, setTarget] = useState<AdjustTarget | null>(null);
  const [reload, setReload] = useState(0);
  const [highlight, setHighlight] = useState<string | null>(null);
  const sequence = useRef(0);

  // Depuis une alerte : la liste se limite à la variante, qui s'ouvre en
  // correction.
  useEffect(() => {
    if (!focusId) {
      return;
    }
    stockApi.variant(focusId).then(
      (item) => {
        setSearch(item.sku);
        setApplied(item.sku);
        setHighlight(item.variantId);
        if (canOperate) {
          setTarget({
            variantId: item.variantId,
            name: variantName(item),
            stock: item.stock,
          });
        }
      },
      (cause: unknown) => setError(errorMessage(cause)),
    );
  }, [focusId, canOperate]);

  useEffect(() => {
    if (highlight && items) {
      document
        .getElementById(`variante-${highlight}`)
        ?.scrollIntoView?.({ block: 'center' });
    }
  }, [highlight, items]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setApplied(search.trim());
      setPages(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  const load = useCallback(async () => {
    const request = ++sequence.current;
    const query = new URLSearchParams({ sort: 'stock' });
    if (applied) {
      query.set('search', applied);
    }
    if (lowStock) {
      query.set('lowStock', 'true');
    }
    if (outOfStock) {
      query.set('outOfStock', 'true');
    }
    if (familyId) {
      query.set('familyId', familyId);
    }
    if (brandId) {
      query.set('brandId', brandId);
    }
    try {
      // « Afficher plus » : les pages déjà vues sont relues ensemble.
      const size = Math.min(pages * PAGE_SIZE, 100);
      const rows: StockItem[] = [];
      let found = 0;
      for (let page = 1; (page - 1) * size < pages * PAGE_SIZE; page++) {
        query.set('page', String(page));
        query.set('pageSize', String(size));
        const result = await stockApi.variants(query);
        rows.push(...result.items);
        found = result.total;
        if (rows.length >= found) {
          break;
        }
      }
      if (request === sequence.current) {
        setItems(rows);
        setTotal(found);
        setError(null);
      }
    } catch (cause) {
      if (request === sequence.current) {
        setError(errorMessage(cause));
      }
    }
  }, [applied, lowStock, outOfStock, familyId, brandId, pages]);

  useEffect(() => {
    void load();
  }, [load, version, reload]);

  useEffect(() => {
    if (admin) {
      stockApi.value().then(
        (result) =>
          setValue(
            `${formatMillimes(result.purchaseMillimes)} (achat) · ${formatMillimes(result.saleMillimes)} (vente)${
              result.variantsWithoutCost
                ? ` · ${result.variantsWithoutCost} sans prix d’achat`
                : ''
            }`,
          ),
        () => setValue(null),
      );
    }
  }, [admin, version, reload]);

  useEffect(() => {
    Promise.all([categoriesApi.list(), brandsApi.list()]).then(
      ([categories, brands]) => setReferences({ categories, brands }),
      (cause: unknown) => setError(errorMessage(cause)),
    );
  }, []);

  const filter = (apply: () => void) => {
    apply();
    setPages(1);
  };
  const check = (
    label: string,
    checked: boolean,
    set: (value: boolean) => void,
  ) => (
    <label className="flex min-h-11 items-center gap-3">
      <input
        type="checkbox"
        className="size-6 shrink-0 accent-brand-navy"
        checked={checked}
        onChange={(event) => filter(() => set(event.target.checked))}
      />
      {label}
    </label>
  );
  const select = (
    label: string,
    current: string,
    set: (value: string) => void,
    options: { id: string; name: string }[],
  ) => (
    <label className="block min-w-0 space-y-1">
      <span className="block font-semibold">{label}</span>
      <select
        className={CONTROL}
        value={current}
        onChange={(event) => filter(() => set(event.target.value))}
      >
        <option value="">Tous</option>
        {options.map((option) => (
          <option key={option.id} value={option.id}>
            {option.name}
          </option>
        ))}
      </select>
    </label>
  );

  const correct = (item: StockItem) =>
    canOperate && (
      <Button
        variant="secondary"
        aria-label={`Corriger ${variantName(item)}`}
        onClick={() => {
          setSuccess(null);
          setTarget({
            variantId: item.variantId,
            name: variantName(item),
            stock: item.stock,
          });
        }}
      >
        Corriger
      </Button>
    );
  const title = (item: StockItem) => (
    <Link
      href={`/produits/${item.productId}`}
      className="flex min-h-11 items-center font-semibold text-brand-navy underline-offset-2 hover:underline"
    >
      {item.productName}
    </Link>
  );
  const quantity = (item: StockItem) => (
    <span className="font-display text-3xl font-semibold">{item.stock}</span>
  );

  return (
    <div className="space-y-3">
      {value && (
        <p className="rounded-ui border border-line bg-white p-3 font-semibold">
          Valeur du stock : {value}
        </p>
      )}
      <div className="space-y-1">
        <label htmlFor="stock-search" className="block font-semibold">
          Rechercher (nom, SKU, code-barres)
        </label>
        <Input
          id="stock-search"
          type="search"
          value={search}
          maxLength={100}
          onChange={(event) => setSearch(event.target.value)}
        />
      </div>
      <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
        {select(
          'Famille',
          familyId,
          setFamily,
          categoryOptions(references?.categories ?? [], 'FAMILY'),
        )}
        {select('Marque', brandId, setBrand, references?.brands ?? [])}
      </div>
      <div className="flex flex-wrap gap-x-6">
        {check('Stock bas', lowStock, setLow)}
        {check('Rupture', outOfStock, setOut)}
      </div>
      {success && <Alert tone="success">{success}</Alert>}
      {error && <Alert>{error}</Alert>}
      {!items && !error && (
        <div role="status" className="space-y-3">
          <span className="sr-only">Chargement…</span>
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
        </div>
      )}
      {items && (
        <p role="status">
          {total} variante{total > 1 ? 's' : ''}
        </p>
      )}

      {items && !desktop && (
        <ul aria-label="Stock" className="grid gap-2 md:grid-cols-2">
          {items.map((item) => (
            <li
              key={item.variantId}
              id={`variante-${item.variantId}`}
              aria-label={variantName(item)}
              aria-current={item.variantId === highlight ? 'true' : undefined}
              className={cn(
                'min-w-0 space-y-2 rounded-ui border bg-white p-3',
                item.variantId === highlight
                  ? 'border-2 border-brand-orange-dark bg-brand-orange-dark/5'
                  : 'border-line',
              )}
            >
              <div className="flex gap-3">
                <Photo item={item} />
                <div className="min-w-0 flex-1">
                  {title(item)}
                  {item.label && <p>{item.label}</p>}
                  <p className="text-sm text-stock-order">{item.sku}</p>
                </div>
                <div className="shrink-0 text-right">{quantity(item)}</div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <StockBadge status={item.stockStatus} />
                <span className="ml-auto">{correct(item)}</span>
              </div>
            </li>
          ))}
        </ul>
      )}

      {items && desktop && items.length > 0 && (
        <table className="w-full border-collapse bg-white text-left [&_th]:whitespace-nowrap">
          <thead>
            <tr className="border-b border-line">
              <th className="p-2">Produit</th>
              <th className="p-2">Variante</th>
              <th className="p-2">Stock</th>
              <th className="p-2">État</th>
              {canOperate && <th className="p-2">Action</th>}
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr
                key={item.variantId}
                id={`variante-${item.variantId}`}
                aria-label={variantName(item)}
                aria-current={item.variantId === highlight ? 'true' : undefined}
                className={cn(
                  'border-b border-line align-top',
                  item.variantId === highlight && 'bg-brand-orange-dark/10',
                )}
              >
                <td className="p-2">
                  <div className="flex gap-2">
                    <Photo item={item} />
                    <div className="min-w-0">{title(item)}</div>
                  </div>
                </td>
                <td className="p-2">
                  <p>{item.label || '—'}</p>
                  <p className="text-sm text-stock-order">{item.sku}</p>
                </td>
                <td className="p-2">{quantity(item)}</td>
                <td className="p-2">
                  <StockBadge status={item.stockStatus} />
                </td>
                {canOperate && <td className="p-2">{correct(item)}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {items && items.length < total && (
        <Button
          variant="secondary"
          fullWidth
          onClick={() => setPages((count) => count + 1)}
        >
          Afficher plus
        </Button>
      )}

      <AdjustSheet
        target={target}
        onClose={() => setTarget(null)}
        onDone={(message) => {
          setTarget(null);
          setSuccess(message);
          setReload((count) => count + 1);
        }}
      />
    </div>
  );
}
