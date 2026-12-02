// Numéros tunisiens : 8 chiffres commençant par 2, 3, 4, 5, 7 ou 9. Toujours
// normalisés au format « +216XXXXXXXX » avant d'être gardés.

const SEPARATORS = /[\s\-.()]/g;
const EIGHT_DIGITS = /^[234579]\d{7}$/;

/** « +216 22 345 678 » → « 22345678 », ou null si le numéro est invalide. */
export function normalizeTunisianPhone(input: string): string | null {
  let digits = input.replace(SEPARATORS, '');
  if (digits.startsWith('+')) {
    digits = digits.slice(1);
  }
  if (!/^\d+$/.test(digits)) {
    return null;
  }
  if (digits.startsWith('00216')) {
    digits = digits.slice('00216'.length);
  } else if (digits.length > 8 && digits.startsWith('216')) {
    digits = digits.slice('216'.length);
  }
  return EIGHT_DIGITS.test(digits) ? digits : null;
}

/** « 22 345 678 » → « +21622345678 », ou null. */
export function toE164(input: string): string | null {
  const digits = normalizeTunisianPhone(input);
  return digits ? `+216${digits}` : null;
}
