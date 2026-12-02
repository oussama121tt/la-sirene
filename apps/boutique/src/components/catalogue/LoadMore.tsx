'use client';

import { Button, buttonVariants } from '@la-sirene/ui/button';
import { cn } from '@la-sirene/ui/cn';

export interface LoadMoreProps {
  shown: number;
  total: number;
  loading: boolean;
  onClick: () => void;
  /** Page suivante : un vrai lien pour les moteurs et sans JavaScript. */
  href?: string;
  className?: string;
}

/** Progression de la liste et bouton « Afficher plus ». */
export function LoadMore({
  shown,
  total,
  loading,
  onClick,
  href,
  className,
}: LoadMoreProps) {
  if (total <= 0 || shown >= total) {
    return null;
  }

  const percent = Math.min(100, Math.max(0, Math.round((shown / total) * 100)));

  return (
    <div className={cn('space-y-3', className)}>
      <p aria-live="polite" className="text-center text-sm text-stock-order">
        {shown} sur {total} {total > 1 ? 'produits' : 'produit'}
      </p>
      <div
        aria-hidden="true"
        className="h-1 w-full overflow-hidden rounded-full bg-line"
      >
        <div
          className="h-full rounded-full bg-gradient-brand"
          style={{ width: `${percent}%` }}
        />
      </div>
      <div className="sm:flex sm:justify-center">
        {href && !loading ? (
          <a
            href={href}
            onClick={(event) => {
              event.preventDefault();
              onClick();
            }}
            className={buttonVariants({
              fullWidth: true,
              className: 'sm:w-auto',
            })}
          >
            Afficher plus
          </a>
        ) : (
          <Button
            fullWidth
            loading={loading}
            onClick={onClick}
            className="sm:w-auto"
          >
            {loading ? 'Chargement…' : 'Afficher plus'}
          </Button>
        )}
      </div>
    </div>
  );
}
