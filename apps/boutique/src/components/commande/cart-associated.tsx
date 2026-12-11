'use client';

import { useEffect, useState } from 'react';
import type { AssociatedData } from '../../lib/api/types';
import { withSameOriginMedia } from '../../lib/media';
import { apiBase } from '../../lib/commande/cart-api';
import { useCart } from '../cart-provider';
import { AssociatedProducts } from './associated-products';

/**
 * « Souvent achetés ensemble » dans le panier : à partir des produits du
 * panier, demandé directement à l'API (comme les suggestions de recherche).
 * Les produits déjà dans le panier ne sont jamais proposés.
 */
export function CartAssociated() {
  const { priced } = useCart();
  const [items, setItems] = useState<AssociatedData['items']>([]);
  const slugs = [
    ...new Set(
      (priced?.items ?? []).map((line) =>
        line.productHref.replace('/produit/', ''),
      ),
    ),
  ].slice(0, 20);
  const key = slugs.join(',');

  useEffect(() => {
    if (!key) {
      setItems([]);
      return;
    }
    const controller = new AbortController();
    fetch(
      `${apiBase()}/api/associated?slugs=${encodeURIComponent(key)}&limit=4`,
      {
        signal: controller.signal,
      },
    )
      .then((response) => (response.ok ? response.json() : { items: [] }))
      .then((data: AssociatedData) =>
        // Images relayées par la boutique elle-même (CSP stricte).
        setItems(withSameOriginMedia(data).items),
      )
      .catch(() => {
        // Une suggestion manquante n'empêche jamais de commander.
      });
    return () => controller.abort();
  }, [key]);

  return <AssociatedProducts items={items} />;
}
