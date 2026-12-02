// Numéros tunisiens : 8 chiffres commençant par 2, 3, 4, 5, 7 ou 9.

const SEPARATORS = /[\s\-.()]/g;
const EIGHT_DIGITS = /^[234579]\d{7}$/;

/**
 * « +216 22 345 678 » → « 22345678 ». Renvoie null si le numéro n'est pas un
 * numéro tunisien valide.
 */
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

/** « 22345678 » → « +216 22 345 678 ». */
export function formatTunisianPhone(digits: string): string {
  const match = /^(\d{2})(\d{3})(\d{3})$/.exec(digits);
  return match ? `+216 ${match[1]} ${match[2]} ${match[3]}` : digits;
}
