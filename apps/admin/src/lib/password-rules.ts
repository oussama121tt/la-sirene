// Mêmes règles que l'API (apps/api/src/auth/password.ts), qui reste juge.
export interface PasswordRule {
  label: string;
  met: boolean;
}

export function passwordRules(password: string): PasswordRule[] {
  const rules = [
    { label: 'Au moins 8 caractères', met: password.length >= 8 },
    { label: 'Au moins une lettre majuscule', met: /\p{Lu}/u.test(password) },
    { label: 'Au moins un chiffre', met: /[0-9]/.test(password) },
  ];
  // Affichée seulement quand elle est enfreinte.
  if (password.length > 128) {
    rules.push({ label: 'Au plus 128 caractères', met: false });
  }
  return rules;
}
