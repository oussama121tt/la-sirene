'use client';

import type { HumanFields } from '../human-check';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import {
  createReview,
  fetchMyReview,
  fetchReviews,
  updateReview,
  type MyReview,
} from '../../lib/avis/reviews-api';
import { fetchMe } from '../../lib/compte/account-api';
import type { ReviewFormValues } from './ReviewForm';
import { ReviewForm } from './ReviewForm';
import { ReviewCard } from './ReviewCard';
import { ReviewSummary } from './ReviewSummary';
import type { Review } from './types';

export interface ReviewsSectionProps {
  productId: string;
  slug: string;
  average: number;
  count: number;
  distribution: Record<1 | 2 | 3 | 4 | 5, number>;
}

const STATUS_LABEL: Record<MyReview['status'], string> = {
  PENDING: 'En attente de vérification.',
  APPROVED: 'Publié.',
  REJECTED: 'Refusé.',
};

/** Avis publiés, et formulaire pour laisser ou modifier le sien. */
export function ReviewsSection({
  productId,
  slug,
  average,
  count,
  distribution,
}: ReviewsSectionProps) {
  const [reviews, setReviews] = useState<Review[] | null>(null);
  // null : pas connecté. undefined : chargement en cours.
  const [myReview, setMyReview] = useState<MyReview | null | undefined>(
    undefined,
  );
  const [connected, setConnected] = useState(false);
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    fetchReviews(slug).then((result) => {
      if (result.ok) setReviews(result.data.items);
    });
    fetchMe().then((me) => {
      if (!me.ok) {
        setConnected(false);
        setMyReview(null);
        return;
      }
      setConnected(true);
      fetchMyReview(productId).then((result) => {
        setMyReview(result.ok ? result.data : null);
      });
    });
  }, [slug, productId]);

  async function handleSubmit(values: ReviewFormValues, human?: HumanFields) {
    const result = myReview
      ? await updateReview(myReview.id, values)
      : await createReview({ productId, ...values, ...human });
    if (result.ok) {
      setMyReview(result.data);
      setEditing(false);
    }
    return result.ok ? { ok: true as const } : { ok: false as const, message: result.message };
  }

  return (
    <section aria-label="Avis clients" className="space-y-6">
      <ReviewSummary average={average} count={count} distribution={distribution} />

      {myReview === undefined ? null : !connected ? (
        <p className="rounded-ui border border-line bg-white p-4 text-ink">
          <Link href="/connexion" className="font-semibold text-brand-navy underline">
            Connectez-vous
          </Link>{' '}
          pour donner votre avis sur ce produit.
        </p>
      ) : myReview && !editing ? (
        <div className="space-y-2 rounded-ui border border-line bg-white p-4">
          <p className="font-semibold text-brand-navy">Votre avis</p>
          <p className="text-sm text-stock-order">{STATUS_LABEL[myReview.status]}</p>
          {myReview.status === 'REJECTED' && myReview.rejectReason && (
            <p className="text-sm text-brand-orange-dark">
              Motif : {myReview.rejectReason}
            </p>
          )}
          <p className="whitespace-pre-line text-ink">{myReview.body}</p>
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="inline-flex min-h-11 items-center font-semibold text-brand-navy underline"
          >
            Modifier mon avis
          </button>
        </div>
      ) : (
        <ReviewForm
          initialValues={
            myReview
              ? { rating: myReview.rating, title: myReview.title ?? '', body: myReview.body }
              : undefined
          }
          onSubmit={handleSubmit}
          submitLabel={myReview ? 'Enregistrer' : 'Publier mon avis'}
        />
      )}

      {reviews && reviews.length > 0 && (
        <ul className="space-y-3">
          {reviews.map((review) => (
            <li key={review.id}>
              <ReviewCard review={review} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
