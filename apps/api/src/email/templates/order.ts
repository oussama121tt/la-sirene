// E-mails liés à une commande (sprint 4.3). Envoyés seulement si le client a
// donné une adresse, et seulement si le réglage correspondant est activé
// (voir ShopSettings.emailOrderReceived/Shipped/Cancelled).
import { layout, oneLine, type RenderedEmail } from './layout.js';

export interface OrderReceivedData {
  orderNumber: string;
  total: string;
}

export function parseOrderReceived(data: unknown): OrderReceivedData {
  const value = (data ?? {}) as Record<string, unknown>;
  if (!value.orderNumber || !value.total) {
    throw new Error('Données de l’e-mail de commande invalides.');
  }
  return {
    orderNumber: oneLine(value.orderNumber, 40),
    total: oneLine(value.total, 20),
  };
}

export function orderReceived(data: unknown): RenderedEmail {
  const { orderNumber, total } = parseOrderReceived(data);
  return layout({
    subject: `Commande ${orderNumber} enregistrée`,
    title: 'Commande enregistrée',
    paragraphs: [
      `Nous avons bien reçu votre commande ${orderNumber}, pour un total de ${total} DT.`,
      'Nous vous appellerons pour confirmer la livraison. Vous recevrez un e-mail à chaque étape.',
    ],
  });
}

/** À l'équipe (adminAlertEmail), pour chaque nouvelle commande. */
export function newOrderAlert(data: unknown): RenderedEmail {
  const { orderNumber, total } = parseOrderReceived(data);
  return layout({
    subject: `Nouvelle commande ${orderNumber}`,
    title: 'Nouvelle commande',
    paragraphs: [
      `Une nouvelle commande ${orderNumber} vient d'être enregistrée, pour un total de ${total} DT.`,
      'Consultez-la depuis la page Commandes de l’administration.',
    ],
  });
}
