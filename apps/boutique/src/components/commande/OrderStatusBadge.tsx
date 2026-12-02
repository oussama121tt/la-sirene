import { cn } from '@la-sirene/ui/cn';
import type { OrderStatus } from './types';

export interface OrderStatusBadgeProps {
  status: OrderStatus;
  className?: string;
}

const STATUSES: Record<OrderStatus, { label: string; tone: string }> = {
  PENDING: {
    label: 'En attente de confirmation',
    tone: 'bg-stock-incoming',
  },
  CONFIRMED: { label: 'Confirmée', tone: 'bg-brand-teal' },
  PREPARING: { label: 'En préparation', tone: 'bg-brand-teal' },
  SHIPPED: { label: 'Expédiée', tone: 'bg-brand-navy' },
  DELIVERED: { label: 'Livrée', tone: 'bg-stock-available' },
  CANCELLED: { label: 'Annulée', tone: 'bg-stock-order' },
  RETURNED: { label: 'Retournée', tone: 'bg-stock-order' },
};

/** État d'une commande : couleur et texte, jamais la couleur seule. */
export function OrderStatusBadge({
  status,
  className,
}: OrderStatusBadgeProps) {
  const { label, tone } = STATUSES[status];

  return (
    <span
      className={cn(
        'inline-flex items-center rounded-ui px-2 py-1 text-sm font-semibold text-white',
        tone,
        className,
      )}
    >
      {label}
    </span>
  );
}
