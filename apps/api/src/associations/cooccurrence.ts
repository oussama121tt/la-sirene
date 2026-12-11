// « Souvent achetés ensemble » : le calcul pur, sans base de données.
// Entrée : pour chaque commande livrée, les produits distincts qu'elle contient.
// Sortie : pour chaque produit, ses compagnons les plus fréquents.

export interface Pair {
  productId: string;
  relatedProductId: string;
  score: number;
}

/** Une paire doit se retrouver dans au moins ce nombre de commandes. */
export const MIN_SCORE = 2;
/** Au plus ce nombre de compagnons gardés par produit. */
export const PER_PRODUCT = 12;
/** Une commande démesurée (revendeur) ne fabrique pas d'associations. */
export const MAX_ITEMS_PER_ORDER = 30;

export function cooccurrences(
  orders: string[][],
  minScore = MIN_SCORE,
  perProduct = PER_PRODUCT,
): Pair[] {
  const counts = new Map<string, number>();
  for (const order of orders) {
    const products = [...new Set(order)].sort();
    if (products.length < 2 || products.length > MAX_ITEMS_PER_ORDER) continue;
    for (let i = 0; i < products.length; i += 1) {
      for (let j = i + 1; j < products.length; j += 1) {
        const key = `${products[i]}\u0000${products[j]}`;
        counts.set(key, (counts.get(key) ?? 0) + 1);
      }
    }
  }
  // Chaque paire vaut dans les deux sens.
  const byProduct = new Map<string, Pair[]>();
  for (const [key, score] of counts) {
    if (score < minScore) continue;
    const [a, b] = key.split('\u0000');
    for (const [productId, relatedProductId] of [
      [a, b],
      [b, a],
    ] as const) {
      const list = byProduct.get(productId) ?? [];
      list.push({ productId, relatedProductId, score });
      byProduct.set(productId, list);
    }
  }
  return [...byProduct.values()].flatMap((list) =>
    list
      .sort(
        (x, y) =>
          y.score - x.score ||
          x.relatedProductId.localeCompare(y.relatedProductId),
      )
      .slice(0, perProduct),
  );
}
