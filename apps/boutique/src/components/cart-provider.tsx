'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  CART_EVENT,
  loadCart,
  notifyCartChanged,
  saveCart,
  type CartItem,
} from '../lib/commande/cart-storage';
import { priceCart, type PricedCart } from '../lib/commande/cart-api';

export type CartStatus = 'idle' | 'loading' | 'ready' | 'error';

export interface CartContextValue {
  /** Quantités demandées : source de vérité, mémorisée dans le navigateur. */
  items: CartItem[];
  /** Dernier recalcul par le serveur (prix, stock, totaux) ; null avant le
   *  premier chargement ou si le panier est vide. */
  priced: PricedCart | null;
  status: CartStatus;
  /** Nombre d'articles (somme des quantités demandées), pour la pastille. */
  count: number;
  add: (variantId: string, quantity?: number) => void;
  setQuantity: (variantId: string, quantity: number) => void;
  remove: (variantId: string) => void;
}

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [priced, setPriced] = useState<PricedCart | null>(null);
  const [status, setStatus] = useState<CartStatus>('idle');
  const hydrated = useRef(false);

  // Hydraté après le premier rendu seulement : le serveur n'a pas accès au
  // localStorage, et un contenu différent casserait l'hydratation React.
  useEffect(() => {
    const sync = () => setItems(loadCart());
    sync();
    hydrated.current = true;
    window.addEventListener(CART_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(CART_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  useEffect(() => {
    if (!hydrated.current) return;
    let cancelled = false;
    setStatus('loading');
    priceCart(items)
      .then((result) => {
        if (cancelled) return;
        setPriced(result);
        setStatus('ready');
        if (result.unknownIds.length > 0) {
          const unknown = new Set(result.unknownIds);
          setItems((current) => {
            const next = current.filter((item) => !unknown.has(item.variantId));
            saveCart(next);
            return next;
          });
        }
      })
      .catch(() => {
        if (!cancelled) setStatus('error');
      });
    return () => {
      cancelled = true;
    };
    // items.length et un résumé des quantités suffisent : la référence du
    // tableau change à chaque modification de toute façon.
  }, [items]);

  const add = useCallback(
    (variantId: string, quantity = 1) => {
      setItems((current) => {
        const existing = current.find((item) => item.variantId === variantId);
        const next = existing
          ? current.map((item) =>
              item.variantId === variantId
                ? { ...item, quantity: item.quantity + quantity }
                : item,
            )
          : [...current, { variantId, quantity }];
        saveCart(next);
        notifyCartChanged();
        return next;
      });
    },
    [],
  );

  const setQuantity = useCallback(
    (variantId: string, quantity: number) => {
      setItems((current) => {
        const next =
          quantity <= 0
            ? current.filter((item) => item.variantId !== variantId)
            : current.map((item) =>
                item.variantId === variantId ? { ...item, quantity } : item,
              );
        saveCart(next);
        notifyCartChanged();
        return next;
      });
    },
    [],
  );

  const remove = useCallback((variantId: string) => setQuantity(variantId, 0), [
    setQuantity,
  ]);

  const count = items.reduce((total, item) => total + item.quantity, 0);

  return (
    <CartContext.Provider
      value={{ items, priced, status, count, add, setQuantity, remove }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart(): CartContextValue {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error('useCart doit être utilisé sous CartProvider.');
  }
  return context;
}
