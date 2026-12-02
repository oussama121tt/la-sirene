import { cn } from '@la-sirene/ui/cn';
import type { PaymentStatus } from './types';

export interface PaymentPillProps {
  status: PaymentStatus;
  className?: string;
}

const STYLES: Record<PaymentStatus, { label: string; tone: string }> = {
  UNPAID: { label: 'Non payée', tone: 'bg-stock-incoming' },
  PAID: { label: 'Payée', tone: 'bg-stock-available' },
};

/** Paiement à la livraison : ambre tant qu'il n'est pas encaissé. */
export function PaymentPill({ status, className }: PaymentPillProps) {
  const { label, tone } = STYLES[status];
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-ui px-2 py-1 text-sm font-semibold whitespace-nowrap text-white',
        tone,
        className,
      )}
    >
      {label}
    </span>
  );
}
