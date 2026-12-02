import { cn } from '@la-sirene/ui/cn';
import { formatRating } from './rating';

export interface StarRatingProps {
  /** Note de 0 à 5 ; les demi-étoiles sont affichées. */
  value: number;
  size?: 'sm' | 'md';
  showValue?: boolean;
  className?: string;
}

const STAR_PATH =
  'M12 2.5l2.9 6.1 6.6.9-4.8 4.7 1.2 6.6L12 17.6 6.1 20.8l1.2-6.6L2.5 9.5l6.6-.9z';

/** Étoiles en lecture seule : pleines, demi (masque) ou contour gris. */
export function StarRating({
  value,
  size = 'md',
  showValue = false,
  className,
}: StarRatingProps) {
  const safeValue = Math.min(5, Math.max(0, value));
  const starClass = size === 'sm' ? 'size-4' : 'size-5';

  return (
    <span
      role="img"
      aria-label={`Note : ${formatRating(safeValue)} sur 5`}
      className={cn('inline-flex items-center gap-1', className)}
    >
      <span aria-hidden="true" className="inline-flex items-center gap-0.5">
        {[0, 1, 2, 3, 4].map((index) => {
          const fill = Math.min(1, Math.max(0, safeValue - index));
          const half = fill >= 0.5 && fill < 1;
          const full = fill >= 1;

          return (
            <svg
              key={index}
              aria-hidden="true"
              viewBox="0 0 24 24"
              className={starClass}
            >
              <path
                d={STAR_PATH}
                className="fill-none stroke-line"
                strokeWidth="1.5"
                strokeLinejoin="round"
              />
              {(full || half) && (
                <path
                  d={STAR_PATH}
                  className={cn(
                    'fill-brand-orange stroke-brand-orange',
                    half && '[clip-path:inset(0_50%_0_0)]',
                  )}
                  strokeWidth="1.5"
                  strokeLinejoin="round"
                />
              )}
            </svg>
          );
        })}
      </span>
      {showValue && (
        <span aria-hidden="true" className="text-sm font-semibold text-ink">
          {formatRating(safeValue)}
        </span>
      )}
    </span>
  );
}
