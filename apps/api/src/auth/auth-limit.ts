/** Limite par défaut des routes sensibles de l'authentification : 5 par minute et par IP. */
export const AUTH_LIMIT_DEFAULT = 5;

/**
 * Limite des routes d'authentification (/csrf, /login…). `AUTH_THROTTLE_LIMIT`
 * n'est lue QUE si NODE_ENV vaut « test » (script e2e local et CI) : en
 * production et en développement, elle est ignorée.
 */
export function authLimit(env: NodeJS.ProcessEnv = process.env): number {
  if (env.NODE_ENV !== 'test') return AUTH_LIMIT_DEFAULT;
  const value = Number(env.AUTH_THROTTLE_LIMIT);
  return Number.isInteger(value) && value > 0 ? value : AUTH_LIMIT_DEFAULT;
}
