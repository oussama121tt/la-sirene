// L'adresse saisie survit à la navigation entre les étapes (livraison →
// récapitulatif) et à un rafraîchissement de la page, mais pas plus : on
// garde ça dans sessionStorage, jamais dans localStorage (ce n'est pas le
// panier, et on ne veut pas la retrouver des jours plus tard).
import type { DeliveryAddress } from '../../components/commande/types';

export interface CheckoutDraft {
  clientRequestId: string;
  delivery: DeliveryAddress;
  email?: string;
}

const KEY = 'commande-en-cours';

function isDraft(value: unknown): value is CheckoutDraft {
  const draft = value as Partial<CheckoutDraft> | null;
  return (
    !!draft &&
    typeof draft.clientRequestId === 'string' &&
    !!draft.delivery &&
    typeof draft.delivery === 'object'
  );
}

export function loadCheckoutDraft(): CheckoutDraft | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(KEY);
    const value = raw ? JSON.parse(raw) : null;
    return isDraft(value) ? value : null;
  } catch {
    return null;
  }
}

export function saveCheckoutDraft(draft: CheckoutDraft): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(KEY, JSON.stringify(draft));
  } catch {
    // Tant pis : la personne devra ressaisir son adresse.
  }
}

export function clearCheckoutDraft(): void {
  if (typeof window === 'undefined') return;
  window.sessionStorage.removeItem(KEY);
}

/** Toujours la même tant que l'étape de livraison n'a pas été quittée : un
 *  nouvel essai (réseau coupé, double clic) renvoie la commande déjà créée
 *  plutôt que d'en créer une seconde (voir orders.service.ts, clientRequestId). */
export function ensureClientRequestId(): string {
  const existing = loadCheckoutDraft();
  return existing?.clientRequestId ?? crypto.randomUUID();
}

export interface PlacedOrderReceipt {
  orderNumber: string;
  phone: string;
  email?: string | null;
}

const RECEIPT_KEY = 'derniere-commande';

/** Lue une seule fois par la page de confirmation, juste après la commande
 *  (jamais par rechargement direct d'URL : rien de confidentiel à l'écran,
 *  mais rien non plus qui doive rester si la page est rouverte plus tard). */
export function savePlacedOrderReceipt(receipt: PlacedOrderReceipt): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(RECEIPT_KEY, JSON.stringify(receipt));
  } catch {
    // Pas grave : la page de confirmation redirigera vers l'accueil.
  }
}

/** Ne retire rien : en mode strict de React, le composant s'exécute deux
 *  fois au montage, et une lecture destructive y perdrait la commande dès
 *  la deuxième exécution. C'est à l'appelant d'effacer (useEffect, au
 *  démontage), jamais pendant le rendu. */
export function peekPlacedOrderReceipt(): PlacedOrderReceipt | null {
  if (typeof window === 'undefined') return null;
  const raw = window.sessionStorage.getItem(RECEIPT_KEY);
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<PlacedOrderReceipt>;
    return typeof value.orderNumber === 'string' && typeof value.phone === 'string'
      ? { orderNumber: value.orderNumber, phone: value.phone, email: value.email ?? null }
      : null;
  } catch {
    return null;
  }
}

export function clearPlacedOrderReceipt(): void {
  if (typeof window === 'undefined') return;
  window.sessionStorage.removeItem(RECEIPT_KEY);
}
