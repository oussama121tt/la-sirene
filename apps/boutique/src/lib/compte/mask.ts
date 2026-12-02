/** « 22345678 » → « +216 •• ••• 678 » : seuls les 3 derniers chiffres restent visibles. */
export function maskPhone(digits: string): string {
  const clean = digits.replace(/\D/g, '');
  const visible = clean.slice(-3).padStart(3, '•');
  return `+216 •• ••• ${visible}`;
}
