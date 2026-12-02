import { cn } from '@la-sirene/ui/cn';
import { formatOrderDate } from '../../lib/commandes/dates';
import {
  allowedTransitions,
  type OrderTransition,
} from '../../lib/commandes/transitions';
import { AdminOrderStatusPill } from './AdminOrderStatusPill';
import { PaymentPill } from './PaymentPill';
import type { AdminOrderStatus, PaymentStatus } from './types';

export interface OrderDetailHeaderProps {
  number: string;
  createdAt: string;
  status: AdminOrderStatus;
  paymentStatus: PaymentStatus;
  onAction: (to: AdminOrderStatus) => void;
  className?: string;
}

function actionClass(transition: OrderTransition, primary: boolean) {
  if (transition.destructive) {
    return 'border border-brand-orange-dark bg-white text-brand-orange-dark hover:bg-surface';
  }
  return primary
    ? 'bg-brand-navy text-white hover:opacity-90'
    : 'border border-brand-navy bg-white text-brand-navy hover:bg-surface';
}

/** En-tête de la commande et changements d'état autorisés. */
export function OrderDetailHeader({
  number,
  createdAt,
  status,
  paymentStatus,
  onAction,
  className,
}: OrderDetailHeaderProps) {
  const transitions = allowedTransitions(status);

  return (
    <header className={cn('space-y-3', className)}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h1 className="font-display text-title font-semibold text-brand-navy">
            Commande {number}
          </h1>
          <p className="text-sm text-stock-order">
            Créée le {formatOrderDate(createdAt, true)}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <AdminOrderStatusPill status={status} />
          <PaymentPill status={paymentStatus} />
        </div>
      </div>

      {transitions.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {transitions.map((transition, index) => (
            <button
              key={transition.to}
              type="button"
              onClick={() => onAction(transition.to)}
              className={cn(
                'inline-flex min-h-11 items-center justify-center rounded-ui px-4 text-base font-semibold transition-[transform,opacity] active:scale-[0.98]',
                actionClass(transition, index === 0),
              )}
            >
              {transition.label}
            </button>
          ))}
        </div>
      )}
    </header>
  );
}
