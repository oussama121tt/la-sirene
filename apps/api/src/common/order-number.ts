/** Numéro affiché d'une commande : « LS-<année>-<seq sur 6 chiffres> ». */
export const orderNumber = (createdAt: Date, seq: number): string =>
  `LS-${createdAt.getUTCFullYear()}-${String(seq).padStart(6, '0')}`;
