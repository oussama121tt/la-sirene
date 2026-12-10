import { notificationActions } from './notification-item';
import type { Notification } from '../lib/stock';

const BASE: Notification = {
  id: 'n1',
  type: 'NEW_ORDER',
  message: 'Nouvelle commande',
  read: false,
  createdAt: '2026-12-10T09:00:00Z',
  productId: null,
  variantId: null,
  orderId: 'o1',
  orderNumber: 'LS-2026-000001',
};

describe('notificationActions', () => {
  it('NEW_ORDER mène à la commande', () => {
    const { primary, secondary } = notificationActions(BASE);
    expect(primary).toEqual({ href: '/commandes/o1', label: 'Voir la commande' });
    expect(secondary).toBeUndefined();
  });

  it('OUT_OF_STOCK mène au stock puis à la fiche produit', () => {
    const item: Notification = {
      ...BASE,
      type: 'OUT_OF_STOCK',
      orderId: null,
      orderNumber: null,
      productId: 'p1',
      variantId: 'v1',
    };
    const { primary, secondary } = notificationActions(item);
    expect(primary).toEqual({ href: '/stock?variante=v1', label: 'Ajuster le stock' });
    expect(secondary).toEqual({ href: '/produits/p1', label: 'Voir la fiche produit' });
  });
});
