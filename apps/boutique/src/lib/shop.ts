// Ce que la boutique sait d'elle-même : saisi par l'administrateur (Réglages),
// jamais écrit en dur. Un champ vide est simplement masqué.
import { formatTunisianPhone } from '@la-sirene/format/phone';

export interface ShopInfo {
  name: string;
  /** « +21622345678 », ou null. */
  phone: string | null;
}

/** Avant tout réglage (ou si l'API ne répond pas) : un nom, pas de téléphone. */
export const NO_SHOP: ShopInfo = { name: 'La Sirène', phone: null };

/** « +21622345678 » → « +216 22 345 678 » (à afficher) ; « tel:+21622345678 » (à appeler). */
export function phoneDisplay(phone: string): string {
  return formatTunisianPhone(phone.replace(/^\+216/, ''));
}
export const phoneHref = (phone: string): string => `tel:${phone}`;
