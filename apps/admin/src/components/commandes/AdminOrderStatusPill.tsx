import { cn } from '@la-sirene/ui/cn';
import { ORDER_STATUS_LABELS } from '../../lib/commandes/transitions';
import type { AdminOrderStatus } from './types';

export interface AdminOrderStatusPillProps {
  status: AdminOrderStatus;
  className?: string;
}

// Mêmes couleurs que la pastille du suivi côté boutique.
const STYLES: Record<AdminOrderStatus, string> = {
  PENDING: 'bg-stock-incoming',
  CONFIRMED: 'bg-brand-teal',
  PREPARING: 'bg-brand-teal',
  SHIPPED: 'bg-brand-navy',
  DELIVERED: 'bg-stock-available',
  CANCELLED: 'bg-stock-order',
  RETURNED: 'bg-stock-order',
};

/** État d'une commande : couleur et texte, jamais la couleur seule. */
export function AdminOrderStatusPill({
  status,
  className,
}: AdminOrderStatusPillProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-ui bg-white px-2 py-1 text-sm font-semibold whitespace-nowrap text-white',
        STYLES[status],
        className,
      )}
    >
      {ORDER_STATUS_LABELS[status]}
    </span>
  );
}
