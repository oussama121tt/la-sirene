'use client';

import { Badge } from '@la-sirene/ui/badge';
import { cn } from '@la-sirene/ui/cn';
import { useState } from 'react';
import type { ModerationReview, ReviewStatus } from './types';

export interface ReviewModerationCardProps {
  review: ModerationReview;
  onApprove: (id: string) => void;
  onReject: (id: string, reason: string) => void;
  className?: string;
}

const STATUS_TONE: Record<ReviewStatus, 'incoming' | 'available' | 'onOrder'> = {
  PENDING: 'incoming',
  APPROVED: 'available',
  REJECTED: 'onOrder',
};

const STATUS_LABEL: Record<ReviewStatus, string> = {
  PENDING: 'En attente',
  APPROVED: 'Publiée',
  REJECTED: 'Refusée',
};

function Stars({ rating }: { rating: number }) {
  const filled = Math.max(0, Math.min(5, Math.round(rating)));
  return (
    <p className="text-lg tracking-wide" aria-hidden="true">
      {'★'.repeat(filled)}
      {'☆'.repeat(Math.max(0, 5 - filled))}
    </p>
  );
}

/** Avis client : note, contenu et décision de modération. */
export function ReviewModerationCard({
  review,
  onApprove,
  onReject,
  className,
}: ReviewModerationCardProps) {
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const pending = review.status === 'PENDING';

  function refuse() {
    if (reason.trim() === '') {
      setError('Choisissez un motif de refus.');
      return;
    }
    setError(null);
    onReject(review.id, reason.trim());
  }

  return (
    <article
      className={cn('rounded-ui border border-line bg-white p-3', className)}
      data-review-id={review.id}
    >
      <header className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-semibold text-brand-navy">{review.productName}</p>
          <p className="text-sm text-stock-order">
            {review.authorName} · {review.createdAt.slice(0, 10)}
          </p>
        </div>
        <Badge tone={STATUS_TONE[review.status]}>{STATUS_LABEL[review.status]}</Badge>
      </header>

      <Stars rating={review.rating} />

      <h3 className="mt-1 font-semibold text-ink">{review.title}</h3>
      <p className="text-sm text-ink">{review.text}</p>

      {pending && (
        <div className="mt-3 space-y-2">
          <label className="block space-y-1 text-sm font-semibold text-ink">
            <span className="block">Motif du refus</span>
            <input
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              className="min-h-11 w-full rounded-ui border border-ink/60 bg-white px-3 text-base text-ink"
            />
          </label>

          {error && (
            <p role="alert" className="text-sm font-medium text-brand-orange-dark">
              {error}
            </p>
          )}

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onApprove(review.id)}
              className="inline-flex min-h-11 items-center rounded-ui bg-brand-navy px-3 font-semibold text-white"
            >
              Approuver
            </button>
            <button
              type="button"
              onClick={refuse}
              className="inline-flex min-h-11 items-center rounded-ui border border-brand-orange-dark bg-white px-3 font-semibold text-brand-orange-dark hover:bg-surface"
            >
              Refuser
            </button>
          </div>
        </div>
      )}

      {review.reply ? (
        <p className="mt-3 rounded-ui bg-surface p-2 text-sm text-ink">
          Réponse : {review.reply}
        </p>
      ) : null}
    </article>
  );
}
