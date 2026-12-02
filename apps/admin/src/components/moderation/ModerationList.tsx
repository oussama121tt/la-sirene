'use client';

import { cn } from '@la-sirene/ui/cn';
import type { ModerationReview } from './types';
import { ReviewModerationCard } from './ReviewModerationCard';

export interface ModerationListProps {
  reviews: ModerationReview[];
  onApprove: (id: string) => void;
  onReject: (id: string, reason: string) => void;
  emptyLabel?: string;
  className?: string;
}

/** Liste des avis à modérer : cartes empilées. */
export function ModerationList({
  reviews,
  onApprove,
  onReject,
  emptyLabel = 'Aucun avis à modérer pour le moment.',
  className,
}: ModerationListProps) {
  if (reviews.length === 0) {
    return <p className={cn('py-6 text-center text-stock-order', className)}>{emptyLabel}</p>;
  }

  return (
    <ul className={cn('space-y-3', className)}>
      {reviews.map((review) => (
        <li key={review.id}>
          <ReviewModerationCard
            review={review}
            onApprove={onApprove}
            onReject={onReject}
          />
        </li>
      ))}
    </ul>
  );
}
