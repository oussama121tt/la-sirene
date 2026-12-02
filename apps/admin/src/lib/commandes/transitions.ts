import type { AdminOrderStatus } from '../../components/commandes/types';

export const ORDER_STATUS_LABELS: Record<AdminOrderStatus, string> = {
  PENDING: 'En attente de confirmation',
  CONFIRMED: 'Confirmée',
  PREPARING: 'En préparation',
  SHIPPED: 'Expédiée',
  DELIVERED: 'Livrée',
  CANCELLED: 'Annulée',
  RETURNED: 'Retournée',
};

export interface OrderTransition {
  to: AdminOrderStatus;
  label: string;
  /** Annulation ou retour : action en orange foncé. */
  destructive?: boolean;
}

const TRANSITIONS: Record<AdminOrderStatus, OrderTransition[]> = {
  PENDING: [
    { to: 'CONFIRMED', label: 'Confirmer' },
    { to: 'CANCELLED', label: 'Annuler', destructive: true },
  ],
  CONFIRMED: [
    { to: 'PREPARING', label: 'Passer en préparation' },
    { to: 'CANCELLED', label: 'Annuler', destructive: true },
  ],
  PREPARING: [
    { to: 'SHIPPED', label: 'Marquer expédiée' },
    { to: 'CANCELLED', label: 'Annuler', destructive: true },
  ],
  SHIPPED: [
    { to: 'DELIVERED', label: 'Marquer livrée' },
    { to: 'RETURNED', label: 'Enregistrer un retour', destructive: true },
  ],
  DELIVERED: [
    { to: 'RETURNED', label: 'Enregistrer un retour', destructive: true },
  ],
  CANCELLED: [],
  RETURNED: [],
};

/** Changements autorisés depuis un état, dans l'ordre d'affichage. */
export function allowedTransitions(
  status: AdminOrderStatus,
): OrderTransition[] {
  return TRANSITIONS[status];
}

/** « Annuler » ou « Enregistrer un retour » exigent un motif. */
export function needsReason(to: AdminOrderStatus): boolean {
  return to === 'CANCELLED' || to === 'RETURNED';
}
