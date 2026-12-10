import { createHash } from 'node:crypto';

/** Convention Idempotency-Key partagée par /api/stock/* et /api/orders. */
export const IDEMPOTENCY_KEY_UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Même contenu, même empreinte, quel que soit l'ordre des champs : détecte
 *  une même clé réutilisée pour une opération différente. */
export function fingerprint(kind: string, payload: unknown): string {
  const stable = (value: unknown): unknown =>
    Array.isArray(value)
      ? value.map(stable)
      : value && typeof value === 'object'
        ? Object.fromEntries(
            Object.entries(value)
              .filter(([, entry]) => entry !== undefined)
              .sort(([a], [b]) => a.localeCompare(b))
              .map(([name, entry]) => [name, stable(entry)]),
          )
        : value;
  return createHash('sha256')
    .update(JSON.stringify([kind, stable(payload)]))
    .digest('hex');
}
