/** Garde uniquement les chiffres, 6 au maximum. */
export function normalizeOtp(input: string): string {
  return input.replace(/\D/g, '').slice(0, 6);
}

/** Vrai pour exactement 6 chiffres. */
export function isCompleteOtp(code: string): boolean {
  return /^\d{6}$/.test(code);
}
