/** « 4,5 » : une décimale seulement quand la note n'est pas entière. */
export function formatRating(value: number): string {
  const clamped = Math.min(5, Math.max(0, value));
  const rounded = Math.round(clamped * 10) / 10;
  return String(rounded).replace('.', ',');
}
