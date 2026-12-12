'use client';

// Même relais et même jeton CSRF que cart-api.ts (voir ce fichier).
import { apiBase, getCsrfToken } from './cart-api';
import type { CartItem } from './cart-storage';
import type { DeliveryAddress } from '../../components/commande/types';

export interface PlaceOrderInput {
  /** Envoyée en en-tête Idempotency-Key, jamais dans le corps. */
  clientRequestId: string;
  items: CartItem[];
  delivery: DeliveryAddress;
  email?: string;
  couponCode?: string;
  /** Anti-spam : champ piège et temps passé (voir human-check.tsx). */
  website?: string;
  filledIn?: number;
}

export interface OrderPlaced {
  orderNumber: string;
  total: string;
  status: 'PENDING';
}

export type PlaceOrderResult =
  | { ok: true; order: OrderPlaced }
  // Le panier a changé (stock, prix) entre l'aperçu et la validation.
  | { ok: false; code: 'PANIER_MODIFIE'; message: string }
  // Adresse ou code promo refusés.
  | { ok: false; code: 'INVALIDE'; message: string }
  | { ok: false; code: 'RESEAU'; message: string };

function post(input: PlaceOrderInput, token: string): Promise<Response> {
  const { clientRequestId, ...body } = input;
  return fetch(`${apiBase()}/api/orders`, {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      'X-CSRF-Token': token,
      'Idempotency-Key': clientRequestId,
    },
    body: JSON.stringify(body),
  });
}

export async function placeOrder(input: PlaceOrderInput): Promise<PlaceOrderResult> {
  let response: Response;
  try {
    response = await post(input, await getCsrfToken());
    if (response.status === 403) {
      response = await post(input, await getCsrfToken(true));
    }
  } catch {
    return {
      ok: false,
      code: 'RESEAU',
      message:
        'La boutique ne parvient pas à joindre le serveur. Réessayez dans quelques instants.',
    };
  }
  if (response.status === 201) {
    return { ok: true, order: (await response.json()) as OrderPlaced };
  }
  if (response.status === 409) {
    const body = (await response.json().catch(() => null)) as {
      code?: string;
      message?: string;
    } | null;
    // CLE_DEJA_UTILISEE (clé d'idempotence réutilisée) n'est pas un panier
    // modifié : rien à gagner à renvoyer vers /panier.
    if (body?.code === 'CLE_DEJA_UTILISEE') {
      return {
        ok: false,
        code: 'INVALIDE',
        message: body.message ?? 'La commande n’a pas pu être enregistrée.',
      };
    }
    return {
      ok: false,
      code: 'PANIER_MODIFIE',
      message:
        body?.message ??
        'Votre panier a changé entre-temps : vérifiez-le avant de valider.',
    };
  }
  const body = (await response.json().catch(() => null)) as {
    message?: string;
  } | null;
  return {
    ok: false,
    code: 'INVALIDE',
    message: body?.message ?? 'La commande n’a pas pu être enregistrée.',
  };
}
