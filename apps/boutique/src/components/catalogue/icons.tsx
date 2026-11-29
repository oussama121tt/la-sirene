// Pictogrammes partagés par les composants du catalogue.
import { cn } from '@la-sirene/ui/cn';

const PATHS = {
  previous: 'M15 5l-7 7 7 7',
  next: 'M9 5l7 7-7 7',
  close: 'M6 6l12 12M18 6L6 18',
} as const;

export function Icon({
  name,
  className = 'size-5',
}: {
  name: keyof typeof PATHS;
  className?: string;
}) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className={cn('fill-none stroke-current stroke-2', className)}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={PATHS[name]} />
    </svg>
  );
}

/** Le poisson des visuels absents et des résultats vides. */
export function FishIcon() {
  return (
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
}
