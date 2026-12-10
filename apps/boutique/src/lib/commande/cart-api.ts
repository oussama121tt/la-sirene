'use client';

// Appel client (navigateur) vers l'adresse de la boutique elle-même, jamais
// directement vers l'API (relayée par next.config.ts, comme pour l'admin) :
// le navigateur ne parle qu'à un seul site, ce qui garde le cookie du compte
// client du même site même depuis un autre appareil du réseau local (étape
// 4.8). Le panier n'a pas de session, mais toute requête qui modifie
// quelque chose reste soumise au contrôle CSRF (origine connue ET jeton à
// double dépôt) : on va chercher le jeton une fois, on le garde en mémoire
// pour la session de la page.
import { withSameOriginMedia } from '../media';
import type { CartItem } from './cart-storage';
import type { CartLine, CartTotals } from '../../components/commande/types';

export class CartPriceError extends Error {}

/** Partagé avec order-api.ts : toujours relative, relayée par Next. */
export function apiBase(): string {
  return '';
}

let csrfToken: string | null = null;

/** Partagé avec order-api.ts : un seul jeton CSRF pour toute la session de page. */
export async function getCsrfToken(fresh = false): Promise<string> {
  if (csrfToken && !fresh) return csrfToken;
  const response = await fetch(`${apiBase()}/api/csrf`, {
    credentials: 'include',
  });
  if (!response.ok) {
    throw new CartPriceError('Impossible de préparer la requête.');
  }
  const body = (await response.json()) as { csrfToken: string };
  csrfToken = body.csrfToken;
  return csrfToken;
}

export interface PricedCart {
  items: CartLine[];
  totals: CartTotals;
  unknownIds: string[];
  changed: boolean;
  couponError?: string | null;
}

function post(
  items: CartItem[],
  couponCode: string | undefined,
  governorate: string | undefined,
  token: string,
): Promise<Response> {
  return fetch(`${apiBase()}/api/cart/price`, {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      'X-CSRF-Token': token,
    },
    body: JSON.stringify({
      items,
      ...(couponCode ? { couponCode } : {}),
      ...(governorate ? { governorate } : {}),
    }),
  });
}

/** Recalcule le panier (et, si fournis, l'effet d'un code promo et les
 *  frais de livraison d'un gouvernorat) ; retente une fois avec un jeton
 *  CSRF neuf si le premier a expiré (403). */
export async function priceCart(
  items: CartItem[],
  couponCode?: string,
  governorate?: string,
): Promise<PricedCart> {
  if (items.length === 0) {
    return {
      items: [],
      totals: { subtotal: '0.000', deliveryFee: null, total: '0.000' },
      unknownIds: [],
      changed: false,
    };
  }
  let response: Response;
  try {
    response = await post(items, couponCode, governorate, await getCsrfToken());
    if (response.status === 403) {
      response = await post(items, couponCode, governorate, await getCsrfToken(true));
    }
  } catch {
    throw new CartPriceError(
      'La boutique ne parvient pas à joindre le panier. Réessayez dans quelques instants.',
    );
  }
  if (!response.ok) {
    throw new CartPriceError('Le panier n’a pas pu être recalculé.');
  }
  return withSameOriginMedia((await response.json()) as PricedCart);
}
