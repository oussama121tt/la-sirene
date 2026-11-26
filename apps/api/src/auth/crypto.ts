import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';

/** Jeton aléatoire de 32 octets (session, CSRF). */
export function randomToken(): string {
  return randomBytes(32).toString('base64url');
}

/**
 * SHA-256 en hexadécimal. Réservé aux valeurs aléatoires à forte entropie
 * (jetons), jamais aux mots de passe.
 */
export function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

/** Comparaison en temps constant. */
export function safeEqual(a: string, b: string): boolean {
  return timingSafeEqual(Buffer.from(sha256(a)), Buffer.from(sha256(b)));
}
