import { Badge } from '@la-sirene/ui/badge';
import { cn } from '@la-sirene/ui/cn';
import { formatDateFr } from '../../lib/commande/dates';
import type { Review } from './types';
import { StarRating } from './StarRating';

export interface ReviewCardProps {
  review: Review;
  className?: string;
}

/** Un avis : texte brut, retours à la ligne conservés, jamais de HTML. */
export function ReviewCard({ review, className }: ReviewCardProps) {
  return (
    <article
      className={cn(
        'rounded-ui border border-line bg-white p-4',
        className,
      )}
    >
      <header className="flex flex-wrap items-center gap-2">
        <p className="font-semibold text-ink">{review.authorName}</p>
        {review.verifiedPurchase && (
          <Badge tone="available" className="text-xs">
            Achat vérifié
          </Badge>
        )}
        <time
          dateTime={review.createdAt}
          className="text-sm text-stock-order"
        >
          {formatDateFr(review.createdAt)}
        </time>
      </header>

      <StarRating value={review.rating} size="sm" className="mt-1" />

      {review.title && (
        <h3 className="mt-2 font-semibold text-brand-navy">{review.title}</h3>
      )}
      <p className="mt-2 whitespace-pre-line text-ink">{review.body}</p>
    </article>
  );
}
