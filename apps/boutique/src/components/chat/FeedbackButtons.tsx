import { cn } from '@la-sirene/ui/cn';

export interface FeedbackButtonsProps {
  value: 'up' | 'down' | null;
  onFeedback: (value: 'up' | 'down') => void;
  className?: string;
}

function Thumb({ down = false }: { down?: boolean }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className={cn('size-4', down && 'rotate-180')}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M7 10v11H3V10h4Zm0 0 4-8a2 2 0 0 1 2 2v5h5.5a2 2 0 0 1 2 2.3l-1.2 7a2 2 0 0 1-2 1.7H7" />
    </svg>
  );
}

/** Retour du client sur une réponse terminée du conseiller. */
export function FeedbackButtons({
  value,
  onFeedback,
  className,
}: FeedbackButtonsProps) {
  const base =
    'inline-flex min-h-11 items-center gap-1.5 rounded-full border px-3 text-sm font-semibold transition-colors duration-150 ease-brand motion-reduce:transition-none';

  return (
    <div className={cn('flex flex-wrap items-center gap-2', className)}>
      <button
        type="button"
        aria-pressed={value === 'up'}
        onClick={() => onFeedback('up')}
        className={cn(
          base,
          value === 'up'
            ? 'border-brand-teal bg-brand-teal text-white'
            : 'border-line bg-white text-stock-order hover:bg-surface',
        )}
      >
        <Thumb />
        Utile
      </button>
      <button
        type="button"
        aria-pressed={value === 'down'}
        onClick={() => onFeedback('down')}
        className={cn(
          base,
          value === 'down'
            ? 'border-brand-orange-dark bg-brand-orange-dark text-white'
            : 'border-line bg-white text-stock-order hover:bg-surface',
        )}
      >
        <Thumb down />
        Pas utile
      </button>
    </div>
  );
}
