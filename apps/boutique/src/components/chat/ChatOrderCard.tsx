import { cn } from '@la-sirene/ui/cn';
import Link from 'next/link';
import { formatDateFr } from '../../lib/commande/dates';
import { OrderStatusBadge } from '../commande/OrderStatusBadge';
import type { ChatMessage } from './types';

export interface ChatOrderCardProps {
  order: NonNullable<ChatMessage['order']>;
  /** Par défaut, la page de suivi de la commande. */
  href?: string;
  className?: string;
}

/** Rappel compact d'une commande, avec son état et le lien de suivi. */
export function ChatOrderCard({
  order,
  href,
  className,
}: ChatOrderCardProps) {
  return (
    <article
      className={cn(
        'space-y-2 rounded-ui border border-line bg-surface p-3',
        className,
      )}
    >
      <p className="font-display font-semibold text-brand-navy">
        Commande n° {order.number}
      </p>
      <OrderStatusBadge status={order.status} />
      <p className="text-sm text-stock-order">
        Mise à jour le {formatDateFr(order.updatedAt)}
      </p>
      <Link
        href={href ?? `/compte/commandes/${encodeURIComponent(order.number)}`}
        className="inline-flex min-h-11 items-center font-semibold text-brand-teal underline underline-offset-2"
      >
        Voir le suivi
      </Link>
    </article>
  );
}
