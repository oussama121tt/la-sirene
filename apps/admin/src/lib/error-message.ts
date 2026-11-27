import { ApiError } from './api';

/** Message clair pour l'utilisateur, sans détail technique. */
export function errorMessage(error: unknown): string {
  const kind = error instanceof ApiError ? error.kind : undefined;
  if (kind === 'rate-limited') {
    return 'Trop de tentatives. Patientez une minute avant de réessayer.';
  }
  if (kind === 'network') {
    return 'Connexion impossible. Vérifiez votre réseau, puis réessayez.';
  }
  return 'Une erreur est survenue. Réessayez dans un instant.';
}
