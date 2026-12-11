'use client';

import { Button } from '@la-sirene/ui/button';
import { Input } from '@la-sirene/ui/input';
import { useCallback, useEffect, useState } from 'react';
import { ApiError } from '../../lib/api';
import { errorMessage } from '../../lib/error-message';
import { couponsApi } from '../../lib/promos/api';
import { Alert } from '../alert';
import { CONTROL } from '../field';
import { CouponForm, type CouponFormValues } from './CouponForm';
import { CouponList } from './CouponList';
import type { Coupon } from '../../lib/promos/discount';

export function CouponsScreen() {
  const [coupons, setCoupons] = useState<Coupon[] | null>(null);
  const [search, setSearch] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<Coupon | null | 'new'>(null);

  const load = useCallback(async () => {
    try {
      setCoupons(await couponsApi.list(search || undefined));
      setError(null);
    } catch (cause) {
      setError(errorMessage(cause));
    }
  }, [search]);

  useEffect(() => {
    const timer = setTimeout(() => void load(), 300);
    return () => clearTimeout(timer);
  }, [load]);

  async function save(values: CouponFormValues) {
    try {
      if (editing && editing !== 'new') {
        await couponsApi.update(editing.id, values);
      } else {
        await couponsApi.create(values);
      }
      setEditing(null);
      await load();
      return { ok: true as const };
    } catch (cause) {
      return {
        ok: false as const,
        message:
          cause instanceof ApiError && cause.kind === 'invalid'
            ? cause.message
            : errorMessage(cause),
      };
    }
  }

  async function toggleActive(coupon: Coupon) {
    try {
      await couponsApi.setActive(coupon.id, !coupon.active);
      await load();
    } catch (cause) {
      setError(errorMessage(cause));
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="font-display text-title font-semibold text-brand-navy">
          Codes promo
        </h1>
        <Button onClick={() => setEditing('new')}>Nouveau code</Button>
      </div>

      {error && <Alert>{error}</Alert>}

      {editing && (
        <div className="rounded-ui border border-line bg-white p-4">
          <CouponForm
            key={editing === 'new' ? 'new' : editing.id}
            initial={editing === 'new' ? null : editing}
            onSave={save}
          />
          <Button variant="secondary" onClick={() => setEditing(null)} className="mt-2">
            Annuler
          </Button>
        </div>
      )}

      <Input
        type="search"
        placeholder="Rechercher un code…"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        className={CONTROL}
        aria-label="Rechercher un code promo"
      />

      {coupons === null ? (
        <p className="py-6 text-center text-stock-order">Chargement…</p>
      ) : (
        <CouponList
          coupons={coupons}
          renderActions={(coupon) => (
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setEditing(coupon)}
                className="font-semibold text-brand-navy underline"
              >
                Modifier
              </button>
              <button
                type="button"
                onClick={() => toggleActive(coupon)}
                className="font-semibold text-brand-navy underline"
              >
                {coupon.active ? 'Désactiver' : 'Activer'}
              </button>
            </div>
          )}
        />
      )}
    </div>
  );
}
