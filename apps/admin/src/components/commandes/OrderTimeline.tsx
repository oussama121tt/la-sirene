import { formatOrderDate } from '../../lib/commandes/dates';
import { ORDER_STATUS_LABELS } from '../../lib/commandes/transitions';
import { cn } from '@la-sirene/ui/cn';
import type { AdminOrderEvent } from './types';

export interface OrderTimelineProps {
  events: AdminOrderEvent[];
  className?: string;
}

/** Historique des changements d’état, du plus ancien au plus récent. */
export function OrderTimeline({
  events,
  className,
}: OrderTimelineProps) {
  if (events.length === 0) {
    return (
      <p className={cn('py-4 text-center text-stock-order', className)}>
        Aucun événement pour cette commande.
      </p>
    );
  }

  return (
    <ol className={cn('space-y-0', className)}>
      {[...events].reverse().map((event, index) => (
        <li
          key={`${event.at}-${event.status}-${index}`}
          className="relative border-l border-line pl-4 pb-4 last:border-l-0 last:pb-0"
        >
          <span
            aria-hidden="true"
            className="absolute -left-[5px] top-1 size-2 rounded-full bg-brand-teal"
          />
          <p className="font-semibold text-ink">
            {ORDER_STATUS_LABELS[event.status]}
          </p>
          <p className="text-sm text-stock-order">
            {formatOrderDate(event.at, true)}
          </p>
          {event.note ? (
            <p className="text-sm text-ink">{event.note}</p>
          ) : null}
          <p className="text-xs text-stock-order">Par {event.authorName}</p>
        </li>
      ))}
    </ol>
  );
}
