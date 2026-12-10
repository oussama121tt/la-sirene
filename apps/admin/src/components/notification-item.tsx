'use client';

import { Badge } from '@la-sirene/ui/badge';
import { Button, buttonVariants } from '@la-sirene/ui/button';
import { cn } from '@la-sirene/ui/cn';
import Link from 'next/link';
import { relativeTime } from '../lib/relative-time';
import { formatDate, type Notification } from '../lib/stock';

/** Les actions d'une notification : la principale, puis une secondaire. */
export function notificationActions(item: Notification) {
  if (item.type === 'NEW_ORDER') {
    return {
      primary: {
        href: `/commandes/${encodeURIComponent(item.orderId ?? '')}`,
        label: 'Voir la commande',
      },
    };
  }
  return {
    // Alerte de stock : on va corriger le stock de cette variante.
    primary: {
      href: `/stock?variante=${encodeURIComponent(item.variantId ?? '')}`,
      label: 'Ajuster le stock',
    },
    secondary: {
      href: `/produits/${encodeURIComponent(item.productId ?? '')}`,
      label: 'Voir la fiche produit',
    },
  };
}

export function NotificationItem({
  item,
  canMark,
  onOpen,
  onMarkRead,
  compact = false,
}: {
  item: Notification;
  canMark: boolean;
  /** Un clic sur une action : la notification est lue (si le rôle le permet). */
  onOpen: (item: Notification) => void;
  onMarkRead?: (item: Notification) => void;
  /** Dans le panneau de la cloche : actions côte à côte, plus serrées. */
  compact?: boolean;
}) {
  const { primary, secondary } = notificationActions(item);
  return (
    <li
      className={cn(
        'min-w-0 space-y-2 rounded-ui border p-3',
        item.read ? 'border-line bg-surface' : 'border-brand-navy bg-white',
      )}
    >
      <p className="flex flex-wrap items-center gap-2">
        <Badge
          tone={
            item.type === 'OUT_OF_STOCK'
              ? 'onOrder'
              : item.type === 'NEW_ORDER'
                ? 'available'
                : 'incoming'
          }
        >
          {item.type === 'OUT_OF_STOCK'
            ? 'Rupture'
            : item.type === 'NEW_ORDER'
              ? 'Nouvelle commande'
              : 'Stock bas'}
        </Badge>
        {!item.read && (
          <span className="rounded-full bg-brand-orange-dark px-2 text-xs font-bold text-white">
            Nouvelle
          </span>
        )}
        <time
          dateTime={item.createdAt}
          title={formatDate(item.createdAt)}
          className="text-sm text-stock-order"
        >
          {relativeTime(item.createdAt)}
          {item.read ? ' · lue' : ''}
        </time>
      </p>
      <p data-name className={item.read ? '' : 'font-semibold'}>
        {item.message}
      </p>
      <div className={cn('flex flex-wrap gap-2', compact && 'items-center')}>
        {primary && (
          <Link
            href={primary.href}
            onClick={() => onOpen(item)}
            className={buttonVariants({ variant: 'primary' })}
          >
            {primary.label}
          </Link>
        )}
        {secondary && (
          <Link
            href={secondary.href}
            onClick={() => onOpen(item)}
            className={buttonVariants({ variant: 'secondary' })}
          >
            {secondary.label}
          </Link>
        )}
        {!item.read && canMark && onMarkRead && (
          <Button variant="ghost" onClick={() => onMarkRead(item)}>
            Marquer comme lu
          </Button>
        )}
      </div>
    </li>
  );
}
