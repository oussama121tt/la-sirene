import { hash, verify } from '@node-rs/argon2';
import { randomBytes } from 'node:crypto';

export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;

/** Renvoie un message nommant les règles non respectées, ou null. */
export function passwordError(password: string): string | null {
  const broken: string[] = [];
  if (password.length < PASSWORD_MIN_LENGTH) {
    broken.push(`au moins ${PASSWORD_MIN_LENGTH} caractères`);
  }
  if (password.length > PASSWORD_MAX_LENGTH) {
    broken.push(`au plus ${PASSWORD_MAX_LENGTH} caractères`);
  }
  if (!/\p{Lu}/u.test(password)) {
    broken.push('au moins une lettre majuscule');
  }
  if (!/[0-9]/.test(password)) {
    broken.push('au moins un chiffre');
  }
  return broken.length
    ? `Le mot de passe doit contenir ${broken.join(', ')}.`
    : null;
}

// OWASP, Password Storage Cheat Sheet : argon2id, 19 Mio, 2 itérations,
// parallélisme 1. argon2id est l'algorithme par défaut de la bibliothèque.
const OPTIONS = { memoryCost: 19_456, timeCost: 2, parallelism: 1 };

export function hashPassword(password: string): Promise<string> {
  return hash(password, OPTIONS);
}

export function verifyPassword(
  passwordHash: string,
  password: string,
): Promise<boolean> {
  return verify(passwordHash, password);
}

let dummy: Promise<string> | undefined;

/** Haché fictif : un e-mail inconnu coûte autant de temps qu'un compte réel. */
export function dummyPasswordHash(): Promise<string> {
  dummy ??= hashPassword(randomBytes(32).toString('base64'));
  return dummy;
}
