'use client';

import { Button } from '@la-sirene/ui/button';
import { GOVERNORATES } from '@la-sirene/format/governorates';
import { useCallback, useEffect, useRef, useState } from 'react';
import { errorMessage } from '../../lib/error-message';
import { ordersApi } from '../../lib/commandes/api';
import { Alert } from '../alert';
import { OrdersFilters, type OrdersFilterValue } from './OrdersFilters';
import { OrdersList } from './OrdersList';
import type { AdminOrderListItem, AdminOrderStatus } from './types';

const DEFAULT_FILTERS: OrdersFilterValue = {
  search: '',
  status: 'ALL',
  period: 'all',
  governorate: '',
};

export function OrdersScreen() {
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [applied, setApplied] = useState(DEFAULT_FILTERS);
  const [pages, setPages] = useState(1);
  const [items, setItems] = useState<AdminOrderListItem[] | null>(null);
  const [total, setTotal] = useState(0);
  const [counts, setCounts] = useState<
    Partial<Record<AdminOrderStatus, number>>
  >({});
  const [error, setError] = useState<string | null>(null);
  const sequence = useRef(0);

  useEffect(() => {
    const timer = setTimeout(() => {
      setApplied(filters);
      setPages(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [filters]);

  const load = useCallback(async () => {
    const request = ++sequence.current;
    try {
      const rows: AdminOrderListItem[] = [];
      let found = 0;
      let seenCounts: Partial<Record<AdminOrderStatus, number>> = {};
      for (let page = 1; page <= pages; page++) {
        const result = await ordersApi.list(applied, page);
        rows.push(...result.items);
        found = result.total;
        seenCounts = result.counts;
        if (rows.length >= found) {
          break;
        }
      }
      if (request === sequence.current) {
        setItems(rows);
        setTotal(found);
        setCounts(seenCounts);
        setError(null);
      }
    } catch (cause) {
      if (request === sequence.current) {
        setError(errorMessage(cause));
      }
    }
  }, [applied, pages]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="space-y-4">
      <h1 className="font-display text-title font-semibold text-brand-navy">
        Commandes
      </h1>

      <OrdersFilters
        value={filters}
        onChange={(patch) => setFilters((current) => ({ ...current, ...patch }))}
        counts={counts}
        governorates={[...GOVERNORATES]}
      />

      {error && <Alert>{error}</Alert>}

      {items === null ? (
        <p className="py-6 text-center text-stock-order">Chargement…</p>
      ) : (
        <>
          <OrdersList orders={items} />
          {items.length < total && (
            <Button
              variant="secondary"
              fullWidth
              onClick={() => setPages((count) => count + 1)}
            >
              Afficher plus ({items.length} / {total})
            </Button>
          )}
        </>
      )}
    </div>
  );
}
