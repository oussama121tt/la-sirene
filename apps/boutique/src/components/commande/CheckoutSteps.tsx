import { cn } from '@la-sirene/ui/cn';
import { CheckIcon } from './icons';

export interface CheckoutStepsProps {
  current: 1 | 2 | 3;
  className?: string;
}

const STEPS = ['Panier', 'Livraison', 'Confirmation'] as const;

/** Fil des trois étapes de la commande, compact dès 320 px. */
export function CheckoutSteps({ current, className }: CheckoutStepsProps) {
  return (
    <nav aria-label="Étapes de la commande" className={cn('min-w-0', className)}>
      <ol className="grid grid-cols-3 gap-1">
        {STEPS.map((label, index) => {
          const number = index + 1;
          const done = number < current;
          const isCurrent = number === current;

          return (
            <li
              key={label}
              aria-current={isCurrent ? 'step' : undefined}
              className="flex min-w-0 flex-col items-center gap-1 text-center sm:flex-row sm:justify-center sm:gap-2 sm:text-left"
            >
              <span
                className={cn(
                  'flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold',
                  done
                    ? 'bg-brand-teal text-white'
                    : isCurrent
                      ? 'bg-brand-navy text-white'
                      : 'border border-line bg-white text-stock-order',
                )}
              >
                {done ? <CheckIcon className="size-4" /> : number}
              </span>
              <span
                className={cn(
                  'text-xs sm:text-sm',
                  isCurrent
                    ? 'font-semibold text-brand-navy'
                    : done
                      ? 'text-ink'
                      : 'text-stock-order',
                )}
              >
                {label}
              </span>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
