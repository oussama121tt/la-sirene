'use client';

import { useCallback, useEffect, useState } from 'react';
import { errorMessage } from '../../lib/error-message';
import { moderationApi } from '../../lib/moderation/api';
import { Alert } from '../alert';
import { ModerationFilters, type ModerationFiltersValue } from './ModerationFilters';
import { ModerationList } from './ModerationList';
import type { ModerationReview, ReviewStatus } from './types';

export function ModerationScreen() {
  const [filters, setFilters] = useState<ModerationFiltersValue>({ status: 'PENDING' });
  const [reviews, setReviews] = useState<ModerationReview[] | null>(null);
  const [counts, setCounts] = useState<Partial<Record<ReviewStatus, number>>>({});
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const status = filters.status === 'ALL' ? undefined : filters.status;
      const result = await moderationApi.list(status);
      setReviews(result.items);
      setCounts(result.counts);
      setError(null);
    } catch (cause) {
      setError(errorMessage(cause));
    }
  }, [filters.status]);

  useEffect(() => {
    void load();
  }, [load]);

  async function approve(id: string) {
    try {
      await moderationApi.approve(id);
      await load();
    } catch (cause) {
      setError(errorMessage(cause));
    }
  }

  async function reject(id: string, reason: string) {
    try {
      await moderationApi.reject(id, reason);
      await load();
    } catch (cause) {
      setError(errorMessage(cause));
    }
  }

  return (
    <div className="space-y-4">
      <h1 className="font-display text-title font-semibold text-brand-navy">
        Avis
      </h1>

      {error && <Alert tone="error">{error}</Alert>}

      <ModerationFilters value={filters} onChange={(patch) => setFilters((v) => ({ ...v, ...patch }))} counts={counts} />

      {reviews && <ModerationList reviews={reviews} onApprove={approve} onReject={reject} />}
    </div>
  );
}
