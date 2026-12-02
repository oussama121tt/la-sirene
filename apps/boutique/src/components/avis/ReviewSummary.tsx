import { cn } from '@la-sirene/ui/cn';
import { formatRating } from './rating';
import { StarRating } from './StarRating';

export interface ReviewSummaryProps {
  average: number;
  count: number;
  distribution: Record<1 | 2 | 3 | 4 | 5, number>;
  className?: string;
}

const STARS: (1 | 2 | 3 | 4 | 5)[] = [5, 4, 3, 2, 1];

/** Note moyenne et répartition par nombre d'étoiles. */
export function ReviewSummary({
  average,
  count,
  distribution,
  className,
}: ReviewSummaryProps) {
  if (count === 0) {
    return (
      <div
        className={cn(
          'rounded-ui border border-line bg-white p-4 text-stock-order',
          className,
        )}
      >
        <p>
          Aucun avis pour le moment. Soyez le premier à donner votre avis.
        </p>
      </div>
    );
  }

  return (
    <div
      className={cn(
        'grid gap-6 rounded-ui border border-line bg-white p-4 sm:grid-cols-[auto_1fr] sm:items-center',
        className,
      )}
    >
      <div className="text-center">
        <p className="font-display text-4xl font-bold text-brand-navy">
          {formatRating(average)}
        </p>
        <StarRating value={average} className="justify-center" />
        <p className="mt-1 text-sm text-stock-order">{count} avis</p>
      </div>

      <ul className="space-y-1">
        {STARS.map((star) => {
          const value = distribution[star] ?? 0;
          const percent = Math.round((value * 100) / count);

          return (
            <li key={star} className="flex items-center gap-2 text-sm">
              <span
                aria-hidden="true"
                className="w-10 shrink-0 text-stock-order"
              >
                {star} ★
              </span>
              <span
                aria-hidden="true"
                className="h-2 flex-1 overflow-hidden rounded-full bg-surface"
              >
                <span
                  className="block h-full rounded-full bg-brand-orange"
                  style={{ width: `${percent}%` }}
                />
              </span>
              <span
                aria-hidden="true"
                className="w-6 shrink-0 text-right tabular-nums text-ink"
              >
                {value}
              </span>
              <span className="sr-only">
                {star} étoiles : {value} avis
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
