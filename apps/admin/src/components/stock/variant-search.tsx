'use client';

// Recherche d'une variante par nom, SKU ou code-barres.
import { Input } from '@la-sirene/ui/input';
import { useEffect, useId, useState } from 'react';
import { errorMessage } from '../../lib/error-message';
import { stockApi, variantName, type StockItem } from '../../lib/stock';
import { Alert } from '../alert';

const DELAY_MS = 300;

export function VariantSearch({
  label,
  action,
  onPick,
}: {
  label: string;
  /** « Ajouter », « Choisir »… (nom accessible des résultats). */
  action: string;
  onPick: (item: StockItem) => void;
}) {
  const id = useId();
  const [search, setSearch] = useState('');
  const [results, setResults] = useState<StockItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const query = search.trim();
    if (query.length < 2) {
      setResults(null);
      return;
    }
    let alive = true;
    const timer = setTimeout(() => {
      stockApi
        .variants(
          new URLSearchParams({ search: query, sort: 'name', pageSize: '8' }),
        )
        .then(
          (page) => {
            if (alive) {
              setResults(page.items);
              setError(null);
            }
          },
          (cause: unknown) => {
            if (alive) {
              setError(errorMessage(cause));
            }
          },
        );
    }, DELAY_MS);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [search]);

  return (
    <div className="space-y-2">
      <div className="space-y-1">
        <label htmlFor={id} className="block font-semibold">
          {label}
        </label>
        <Input
          id={id}
          type="search"
          value={search}
          maxLength={100}
          autoComplete="off"
          onChange={(event) => setSearch(event.target.value)}
        />
      </div>
      {error && <Alert>{error}</Alert>}
      {results?.length === 0 && <p role="status">Aucun produit trouvé.</p>}
      {results && results.length > 0 && (
        <ul aria-label="Résultats" className="space-y-1">
          {results.map((item) => (
            <li key={item.variantId}>
              <button
                type="button"
                aria-label={`${action} ${variantName(item)}`}
                onClick={() => {
                  onPick(item);
                  setSearch('');
                }}
                className="min-h-11 w-full rounded-ui border border-line bg-white p-2 text-left"
              >
                <span data-name className="block font-semibold">
                  {variantName(item)}
                </span>
                <span className="block text-sm text-stock-order">
                  {item.sku} · stock {item.stock}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
