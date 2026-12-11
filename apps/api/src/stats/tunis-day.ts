// Jour civil à Tunis (étape 4.9) : Africa/Tunis est fixé UTC+1 depuis 2009,
// sans heure d'été. Même décalage que excel/cells.ts::tunisDay, pour que le
// tableau de bord et les exports désignent le même jour.
export { tunisDay } from '../excel/cells.js';

/** Bornes UTC d'un jour civil à Tunis (« 2026-12-10 » → [00h00, 24h00[). */
export function tunisDayBounds(day: string): { start: Date; end: Date } {
  const start = new Date(`${day}T00:00:00+01:00`);
  const end = new Date(start.getTime() + 86_400_000);
  return { start, end };
}
