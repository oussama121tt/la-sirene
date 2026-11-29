import { buttonVariants } from '@la-sirene/ui/button';
import { cn } from '@la-sirene/ui/cn';
import Link from 'next/link';
import type { ReactNode } from 'react';

export interface EmptyStateProps {
  title: string;
  description?: string;
  action?: { label: string; href: string };
  icon?: ReactNode;
  className?: string;
}

const DEFAULT_ICON = (
  <svg
    aria-hidden="true"
    viewBox="0 0 48 48"
    className="size-12 fill-none stroke-current stroke-2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M4 24c7-8 15-11 22-11 6 0 11 4 14 11-3 7-8 11-14 11-7 0-15-3-22-11Z" />
    <path d="M40 24l6-7v14l-6-7Z" />
    <circle cx="15" cy="21" r="1.5" className="fill-current" />
  </svg>
);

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
        {icon ?? DEFAULT_ICON}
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
