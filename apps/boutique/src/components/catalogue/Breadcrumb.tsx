import { cn } from '@la-sirene/ui/cn';
import Link from 'next/link';

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

export interface BreadcrumbProps {
  items: BreadcrumbItem[];
  className?: string;
}

/** Fil d'Ariane : une seule ligne, défilement horizontal si nécessaire. */
export function Breadcrumb({ items, className }: BreadcrumbProps) {
  return (
    <nav
      aria-label="Fil d'Ariane"
      className={cn('min-w-0', className)}
    >
      <ol className="flex items-center gap-1 overflow-x-auto whitespace-nowrap [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {items.map((item, index) => {
          const last = index === items.length - 1;
          return (
            <li
              key={`${item.label}-${index}`}
              className="flex shrink-0 items-center gap-1"
            >
              {index > 0 && (
                <span aria-hidden="true" className="text-stock-order">
                  ›
                </span>
              )}
              {item.href && !last ? (
                <Link
                  href={item.href}
                  className="inline-flex min-h-11 items-center text-sm font-semibold text-brand-teal hover:opacity-80 focus-visible:ring-2 focus-visible:ring-brand-teal"
                >
                  {item.label}
                </Link>
              ) : (
                <span
                  aria-current={last ? 'page' : undefined}
                  className="inline-flex min-h-11 items-center text-sm text-stock-order"
                >
                  {item.label}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
