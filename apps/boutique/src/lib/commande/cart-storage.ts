// Le panier vit dans le navigateur (localStorage) : rien côté serveur avant
// la commande. Seuls l'identifiant de variante et la quantité sont gardés —
// prix, nom, image et stock sont relus à chaque fois (voir cart-api.ts).
export interface CartItem {
  variantId: string;
  quantity: number;
}

const KEY = 'panier';

function readRaw(): unknown {
  try {
    const raw = window.localStorage.getItem(KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function isCartItem(value: unknown): value is CartItem {
  return (
    !!value &&
    typeof value === 'object' &&
    typeof (value as CartItem).variantId === 'string' &&
    Number.isInteger((value as CartItem).quantity) &&
    (value as CartItem).quantity > 0
  );
}

/** Jamais lancé : un contenu corrompu ou d'un autre format vaut panier vide. */
export function loadCart(): CartItem[] {
  if (typeof window === 'undefined') return [];
  const value = readRaw();
  return Array.isArray(value) ? value.filter(isCartItem) : [];
}

export function saveCart(items: CartItem[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(items));
  } catch {
    // Stockage plein ou désactivé (navigation privée) : le panier ne
    // survivra pas à la page, mais la session en cours fonctionne.
  }
}

/** Avertit les autres onglets (l'évènement « storage » ne se déclenche pas
 *  dans l'onglet qui écrit lui-même). */
export const CART_EVENT = 'panier:changement';
export function notifyCartChanged(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(CART_EVENT));
  }
}
