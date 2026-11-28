// Clé d'idempotence : la même pour un même envoi, même répété après une
// coupure réseau. Une nouvelle seulement quand le contenu change ou après un
// succès.
import { useCallback, useRef } from 'react';

/**
 * UUID v4. « randomUUID » n'existe qu'en contexte sécurisé (HTTPS ou
 * localhost) : sur un téléphone en HTTP local, on passe par getRandomValues.
 */
export function uuid(): string {
  if (typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0'));
  return [
    hex.slice(0, 4),
    hex.slice(4, 6),
    hex.slice(6, 8),
    hex.slice(8, 10),
    hex.slice(10),
  ]
    .map((part) => part.join(''))
    .join('-');
}

export function useOperationKey() {
  const current = useRef<{ content: string; key: string } | null>(null);
  const keyFor = useCallback((payload: unknown) => {
    const content = JSON.stringify(payload);
    if (current.current?.content !== content) {
      current.current = { content, key: uuid() };
    }
    return current.current.key;
  }, []);
  const done = useCallback(() => {
    current.current = null;
  }, []);
  return { keyFor, done };
}
