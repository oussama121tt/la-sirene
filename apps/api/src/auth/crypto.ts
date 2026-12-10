import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

/** Jeton aléatoire de 32 octets (session, CSRF). */
export function randomToken(): string {
  return randomBytes(32).toString('base64url');
}

/**
 * SHA-256 en hexadécimal. Réservé aux valeurs aléatoires à forte entropie
 * (jetons), jamais aux mots de passe ni aux codes courts (voir hashLowEntropy).
 */
export function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

/** Comparaison en temps constant. */
export function safeEqual(a: string, b: string): boolean {
  return timingSafeEqual(Buffer.from(sha256(a)), Buffer.from(sha256(b)));
}

/**
 * Pour une valeur à faible entropie (code à 6 chiffres, par exemple) : un
 * essai exhaustif d'un condensé SHA-256 prend moins d'une seconde pour un
 * million de possibilités. `scrypt` rend chaque essai coûteux (temps et
 * mémoire), même avec le sel visible (le sel n'a pas besoin d'être secret :
 * c'est le coût qui protège, pas sa confidentialité).
 */
export function hashLowEntropy(value: string, salt: string): string {
  return scryptSync(value, salt, 32).toString('hex');
}

export function safeEqualLowEntropy(
  value: string,
  salt: string,
  expectedHash: string,
): boolean {
  return timingSafeEqual(
    Buffer.from(hashLowEntropy(value, salt), 'hex'),
    Buffer.from(expectedHash, 'hex'),
  );
}
