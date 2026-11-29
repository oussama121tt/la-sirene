import { buttonVariants } from '@la-sirene/ui/button';
import { cn } from '@la-sirene/ui/cn';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { FishIcon } from './icons';

export interface EmptyStateProps {
  title: string;
  description?: string;
  action?: { label: string; href: string };
  icon?: ReactNode;
  className?: string;
}

/** Résultat vide : une explication et, si besoin, un chemin de retour. */
export function EmptyState({
  title,
  description,
  action,
  icon,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-center gap-3 rounded-ui border border-line bg-white px-4 py-10 text-center',
        className,
      )}
    >
      <div aria-hidden="true" className="text-stock-order">
        {icon ?? <FishIcon />}
      </div>
      <h2 className="text-heading font-semibold text-brand-navy">{title}</h2>
      {description && (
        <p className="max-w-prose text-stock-order">{description}</p>
      )}
      {action && (
        <Link href={action.href} className={buttonVariants()}>
          {action.label}
        </Link>
      )}
    </div>
  );
}
