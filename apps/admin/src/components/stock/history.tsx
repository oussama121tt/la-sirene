'use client';

// Onglet « Historique ».
import { Button } from '@la-sirene/ui/button';
import { Input } from '@la-sirene/ui/input';
import { Skeleton } from '@la-sirene/ui/skeleton';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { errorMessage } from '../../lib/error-message';
import {
  formatDate,
  MOTIF_NAMES,
  REASON_NAMES,
  signed,
  stockApi,
  variantName,
  type Movement,
} from '../../lib/stock';
import { Alert } from '../alert';
import { CONTROL } from '../field';
import { VariantSearch } from './variant-search';

export interface HistoryTarget {
  variantId?: string;
  productId?: string;
  name: string;
}

function reasonText(movement: Movement) {
  if (movement.motif === 'INITIAL') {
    return 'Stock initial';
  }
  const reason = REASON_NAMES[movement.reason];
  return movement.motif ? `${reason} · ${MOTIF_NAMES[movement.motif]}` : reason;
}

export function History({
  initial,
  version,
}: {
  /** Filtre demandé par l'adresse (fiche produit). */
  initial: HistoryTarget | null;
  version: number;
}) {
  const [reason, setReason] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [target, setTarget] = useState(initial);
  const [items, setItems] = useState<Movement[] | null>(null);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const sequence = useRef(0);

  const load = useCallback(
    async (page: number) => {
      const request = ++sequence.current;
      const query = new URLSearchParams({ page: String(page) });
      if (reason) {
        query.set('reason', reason);
      }
      if (from) {
        query.set('from', from);
      }
      if (to) {
        query.set('to', to);
      }
      if (target?.variantId) {
        query.set('variantId', target.variantId);
      } else if (target?.productId) {
        query.set('productId', target.productId);
      }
      try {
        const result = await stockApi.movements(query);
        if (request === sequence.current) {
          setItems((current) =>
            page === 1 ? result.items : [...(current ?? []), ...result.items],
          );
          setTotal(result.total);
          setError(null);
        }
      } catch (cause) {
        if (request === sequence.current) {
          setError(errorMessage(cause));
        }
      }
    },
    [reason, from, to, target],
  );

  useEffect(() => {
    void load(1);
  }, [load, version]);

  const date = (label: string, value: string, set: (v: string) => void) => (
    <label className="block min-w-0 space-y-1">
      <span className="block font-semibold">{label}</span>
      <Input
        type="date"
        value={value}
        onChange={(event) => set(event.target.value)}
      />
    </label>
  );

  return (
    <div className="space-y-3">
      {/* Libellé séparé : le nom du champ ne reprend pas ses options. */}
      <div className="space-y-1">
        <label htmlFor="history-reason" className="block font-semibold">
          Raison
        </label>
        <select
          id="history-reason"
          className={CONTROL}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
        >
          <option value="">Toutes</option>
          {Object.entries(REASON_NAMES).map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
      </div>
      <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
        {date('Du', from, setFrom)}
        {date('Au', to, setTo)}
      </div>
      {target ? (
        <Button
          variant="secondary"
          className="max-w-full rounded-full text-sm"
          aria-label={`Retirer le filtre ${target.name}`}
          onClick={() => setTarget(null)}
        >
          <span data-name>{target.name}</span> <span aria-hidden="true">×</span>
        </Button>
      ) : (
        <VariantSearch
          label="Produit"
          action="Filtrer sur"
          onPick={(item) =>
            setTarget({
              productId: item.productId,
              name: item.productName,
            })
          }
        />
      )}
      {error && <Alert>{error}</Alert>}
      {!items && !error && (
        <div role="status" className="space-y-3">
          <span className="sr-only">Chargement…</span>
          <Skeleton className="h-20" />
          <Skeleton className="h-20" />
        </div>
      )}
      {items && (
        <p role="status">
          {total} mouvement{total > 1 ? 's' : ''}
        </p>
      )}
      <ul aria-label="Mouvements" className="space-y-2">
        {items?.map((movement) => (
          <li
            key={movement.id}
            className="min-w-0 rounded-ui border border-line bg-white p-3"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm text-stock-order">
                  {formatDate(movement.createdAt)}
                </p>
                <Link
                  href={`/produits/${movement.productId}`}
                  className="flex min-h-11 items-center font-semibold text-brand-navy"
                >
                  <span data-name>
                    {variantName({
                      productName: movement.productName,
                      label: movement.variantLabel,
                    })}
                  </span>
                </Link>
              </div>
              <p
                className={`shrink-0 font-display text-2xl font-semibold ${
                  movement.delta > 0
                    ? 'text-stock-available'
                    : 'text-stock-order'
                }`}
              >
                {signed(movement.delta)}
              </p>
            </div>
            <p>
              Stock : {movement.stockBefore} → {movement.stockAfter}
            </p>
            <p>{reasonText(movement)}</p>
            <p className="text-sm text-stock-order">
              {[
                movement.actor?.name,
                movement.reference && `Réf. ${movement.reference}`,
                // La note du stock initial répéterait le motif.
                movement.motif !== 'INITIAL' && movement.note,
              ]
                .filter(Boolean)
                .join(' · ')}
            </p>
          </li>
        ))}
      </ul>
      {items && items.length < total && (
        <Button
          variant="secondary"
          fullWidth
          onClick={() => void load(Math.floor(items.length / 25) + 1)}
        >
          Afficher plus
        </Button>
      )}
    </div>
  );
}
