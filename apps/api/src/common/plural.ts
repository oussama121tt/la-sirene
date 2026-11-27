/** « 0 produit », « 1 produit », « 2 produits ». */
export function plural(count: number, one: string, many = `${one}s`): string {
  return `${count} ${count > 1 ? many : one}`;
}
