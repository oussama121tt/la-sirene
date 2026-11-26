import { passwordError } from './password.js';

describe('passwordError', () => {
  it.each([
    ['abcdefgh', 'au moins une lettre majuscule, au moins un chiffre'],
    ['Abcdefgh', 'au moins un chiffre'],
    ['Abc1', 'au moins 8 caractères'],
    [`A1${'a'.repeat(127)}`, 'au plus 128 caractères'],
  ])('refuse « %s »', (password, rule) => {
    expect(passwordError(password)).toBe(
      `Le mot de passe doit contenir ${rule}.`,
    );
  });

  it.each(['Sirene2026', 'Écume2026', `A1${'a'.repeat(126)}`])(
    'accepte « %s »',
    (password) => {
      expect(passwordError(password)).toBeNull();
    },
  );
});
