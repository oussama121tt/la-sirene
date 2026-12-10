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

export type CouponApplyResult = { ok: true } | { ok: false; message: string };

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
  /** Après une commande enregistrée : panier et code promo repartent à zéro. */
  clear: () => void;
  /** Code promo appliqué au panier (pas encore à la commande). */
  couponCode: string | null;
  applyCoupon: (code: string) => Promise<CouponApplyResult>;
  removeCoupon: () => void;
}

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [priced, setPriced] = useState<PricedCart | null>(null);
  const [status, setStatus] = useState<CartStatus>('idle');
  const [couponCode, setCouponCode] = useState<string | null>(null);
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
    priceCart(items, couponCode ?? undefined)
      .then((result) => {
        if (cancelled) return;
        setPriced(result);
        setStatus('ready');
        // Un code devenu invalide (limite atteinte, désactivé entre-temps)
        // ne reste pas affiché comme appliqué.
        if (result.couponError && couponCode) setCouponCode(null);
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
  }, [items, couponCode]);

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

  const applyCoupon = useCallback(
    async (code: string): Promise<CouponApplyResult> => {
      try {
        const result = await priceCart(items, code);
        if (result.couponError) {
          return { ok: false, message: result.couponError };
        }
        setPriced(result);
        setCouponCode(code);
        return { ok: true };
      } catch {
        return { ok: false, message: 'Le code n’a pas pu être vérifié.' };
      }
    },
    [items],
  );

  const removeCoupon = useCallback(() => setCouponCode(null), []);

  const clear = useCallback(() => {
    saveCart([]);
    notifyCartChanged();
    setItems([]);
    setCouponCode(null);
  }, []);

  const count = items.reduce((total, item) => total + item.quantity, 0);

  return (
    <CartContext.Provider
      value={{
        items,
        priced,
        status,
        count,
        add,
        setQuantity,
        remove,
        clear,
        couponCode,
        applyCoupon,
        removeCoupon,
      }}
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
