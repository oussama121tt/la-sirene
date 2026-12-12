'use client';

// Même relais et même jeton CSRF que compte/account-api.ts.
import { apiBase, getCsrfToken } from '../commande/cart-api';
import type { Review } from '../../components/avis/types';

export type ReviewsResult<T> =
  | { ok: true; data: T }
  | { ok: false; message: string };

async function call<T>(
  path: string,
  init: { method: string; body?: unknown } = { method: 'GET' },
): Promise<ReviewsResult<T>> {
  const needsCsrf = init.method !== 'GET';
  let response: Response;
  const run = async (token?: string) =>
    fetch(`${apiBase()}/api${path}`, {
      method: init.method,
      credentials: 'include',
      headers: {
        ...(init.body ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { 'X-CSRF-Token': token } : {}),
      },
      body: init.body ? JSON.stringify(init.body) : undefined,
    });
  try {
    response = await run(needsCsrf ? await getCsrfToken() : undefined);
    if (needsCsrf && response.status === 403) {
      response = await run(await getCsrfToken(true));
    }
  } catch {
    return { ok: false, message: 'Impossible de joindre le serveur.' };
  }
  if (response.ok) {
    return { ok: true, data: (await response.json()) as T };
  }
  const body = (await response.json().catch(() => null)) as {
    message?: string;
  } | null;
  return { ok: false, message: body?.message ?? 'Une erreur est survenue.' };
}

export interface ReviewsPage {
  items: Review[];
  total: number;
  page: number;
  pageSize: number;
}

export const fetchReviews = (slug: string, page = 1) =>
  call<ReviewsPage>(
    `/reviews?product=${encodeURIComponent(slug)}&page=${page}`,
  );

export interface MyReview {
  id: string;
  productId: string;
  rating: number;
  title: string | null;
  body: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  rejectReason: string | null;
}

export const fetchMyReview = (productId: string) =>
  call<MyReview | null>(
    `/reviews/mine?product=${encodeURIComponent(productId)}`,
  );

export const createReview = (body: {
  productId: string;
  rating: number;
  title?: string;
  body: string;
  website?: string;
  filledIn?: number;
}) => call<MyReview>('/reviews', { method: 'POST', body });

export const updateReview = (
  id: string,
  body: { rating: number; title?: string; body: string },
) => call<MyReview>(`/reviews/${id}`, { method: 'PATCH', body });
