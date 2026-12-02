import { cn } from '@la-sirene/ui/cn';
import { formatDateFr } from '../../lib/commande/dates';
import { CheckIcon, CrossIcon } from './icons';
import type { OrderStatus, OrderStatusEvent } from './types';

export interface OrderTimelineProps {
  /** Événements dans l'ordre chronologique. */
  events: OrderStatusEvent[];
  current: OrderStatus;
  className?: string;
}

const STEPS: { status: OrderStatus; label: string }[] = [
  { status: 'PENDING', label: 'En attente' },
  { status: 'CONFIRMED', label: 'Confirmée' },
  { status: 'PREPARING', label: 'En préparation' },
  { status: 'SHIPPED', label: 'Expédiée' },
  { status: 'DELIVERED', label: 'Livrée' },
];

const TERMINAL_LABELS: Partial<Record<OrderStatus, string>> = {
  CANCELLED: 'Commande annulée',
  RETURNED: 'Commande retournée',
};

/** Frise verticale du suivi de commande. */
export function OrderTimeline({
  events,
  current,
  className,
}: OrderTimelineProps) {
  const byStatus = new Map<OrderStatus, OrderStatusEvent>();
  for (const event of events) {
    byStatus.set(event.status, event);
  }

  const terminal = current === 'CANCELLED' || current === 'RETURNED';
  const currentIndex = STEPS.findIndex((step) => step.status === current);
  const lastReached = STEPS.reduce(
    (last, step, index) => (byStatus.has(step.status) ? index : last),
    -1,
  );
  const steps = terminal ? STEPS.slice(0, lastReached + 1) : STEPS;

  const terminalEvent = terminal ? byStatus.get(current) : undefined;
  const terminalLabel = TERMINAL_LABELS[current];

  return (
    <ol className={cn('space-y-0', className)}>
      {steps.map((step, index) => {
        const reached = terminal || index <= currentIndex;
        const isCurrent = !terminal && step.status === current;
        const event = byStatus.get(step.status);

        return (
          <li
            key={step.status}
            aria-current={isCurrent ? 'step' : undefined}
            className="relative flex gap-3 pb-5 last:pb-0"
          >
            <span
              aria-hidden="true"
              className={cn(
                'absolute top-6 bottom-0 left-3 w-px -translate-x-1/2',
                reached ? 'bg-brand-teal/40' : 'bg-line',
              )}
            />
            <span
              className={cn(
                'relative z-10 mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full',
                reached
                  ? 'bg-brand-teal text-white'
                  : 'border border-line bg-white',
                isCurrent && 'ring-2 ring-brand-navy ring-offset-2',
              )}
            >
              {reached ? (
                <CheckIcon className="size-3.5" />
              ) : (
                <span className="size-2 rounded-full bg-line" />
              )}
            </span>
            <div className="min-w-0 pt-0.5">
              <p
                className={cn(
                  'text-sm',
                  isCurrent
                    ? 'font-semibold text-brand-navy'
                    : reached
                      ? 'text-ink'
                      : 'text-stock-order',
                )}
              >
                {step.label}
              </p>
              {event && (
                <p className="text-xs text-stock-order">
                  {formatDateFr(event.at, true)}
                </p>
              )}
            </div>
          </li>
        );
      })}

      {terminal && terminalLabel && (
        <li
          aria-current="step"
          className="relative flex gap-3 pb-0"
        >
          <span
            className="relative z-10 mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-stock-order text-white"
          >
            <CrossIcon className="size-3.5" />
          </span>
          <div className="min-w-0 pt-0.5">
            <p className="text-sm font-semibold text-stock-order">
              {terminalLabel}
            </p>
            {terminalEvent && (
              <p className="text-xs text-stock-order">
                {formatDateFr(terminalEvent.at, true)}
              </p>
            )}
            {terminalEvent?.note && (
              <p className="mt-1 text-xs text-stock-order">
                {terminalEvent.note}
              </p>
            )}
          </div>
        </li>
      )}
    </ol>
  );
}
