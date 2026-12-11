// Transitions de statut d'une commande (admin, étape 4.5). Même graphe que
// apps/admin/src/lib/commandes/transitions.ts (l'admin n'affiche que les
// boutons permis ; ceci est le dernier rempart côté serveur).
import type { OrderStatus } from '../generated/prisma/client.js';

const TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  PENDING: ['CONFIRMED', 'CANCELLED'],
  CONFIRMED: ['PREPARING', 'CANCELLED'],
  PREPARING: ['SHIPPED', 'CANCELLED'],
  SHIPPED: ['DELIVERED', 'RETURNED'],
  DELIVERED: ['RETURNED'],
  CANCELLED: [],
  RETURNED: [],
};

export function canTransition(from: OrderStatus, to: OrderStatus): boolean {
  return TRANSITIONS[from].includes(to);
}

/** Les articles reviennent en stock à l'annulation ou au retour. */
export function restocksOn(to: OrderStatus): boolean {
  return to === 'CANCELLED' || to === 'RETURNED';
}

/** Paiement à la livraison : encaissé à ce passage. */
export function paysOn(to: OrderStatus): boolean {
  return to === 'DELIVERED';
}
