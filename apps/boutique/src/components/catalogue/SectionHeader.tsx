import { cn } from '@la-sirene/ui/cn';
import Link from 'next/link';

export interface SectionHeaderProps {
  title: string;
  href?: string;
  linkLabel?: string;
  as?: 'h2' | 'h3';
  className?: string;
}

/** Titre de section en Oswald, avec un lien « Voir tout » facultatif. */
export function SectionHeader({
  title,
  href,
  linkLabel = 'Voir tout',
  as = 'h2',
  className,
}: SectionHeaderProps) {
  const Heading = as;

  return (
    <div
      className={cn(
        'flex items-center justify-between gap-3',
        className,
      )}
    >
      <Heading className="font-display text-title font-semibold text-brand-navy">
        {title}
      </Heading>
      {href && (
        <Link
          href={href}
          className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-ui px-1 text-sm font-semibold text-brand-teal hover:opacity-80 focus-visible:ring-2 focus-visible:ring-brand-teal"
        >
          {linkLabel}
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            className="size-4 fill-none stroke-current stroke-2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M9 5l7 7-7 7" />
          </svg>
        </Link>
      )}
    </div>
  );
}
