// Désactiver une marque ou une famille masque ses produits de la boutique :
// l'administrateur le confirme, avec le nombre fourni par l'API.
export function hideWarning(
  count: number,
  subject: 'marque' | 'catégorie',
): string {
  return count > 1
    ? `${count} produits publiés de cette ${subject} seront masqués de la boutique. Continuer ?`
    : `${count} produit publié de cette ${subject} sera masqué de la boutique. Continuer ?`;
}

/** Vrai s'il n'y a rien à masquer, ou si l'administrateur accepte. */
export function confirmHide(
  count: number,
  subject: 'marque' | 'catégorie',
): boolean {
  return count === 0 || window.confirm(hideWarning(count, subject));
}

/** Une technique désactivée ne masque aucun produit. */
export const hiddenByCategory = (category: {
  type: string;
  publishedProductCount: number;
}) => (category.type === 'FAMILY' ? category.publishedProductCount : 0);
