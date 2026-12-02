// Compte fictif, recréé dans la base de TEST à chaque lancement.
export const SESSION_FILE = 'e2e/.auth/admin.json';

/**
 * Sessions FICTIVES des autres rôles, créées dans la base de TEST : /login est
 * limité à 5 essais par minute.
 */
export const E2E_SESSIONS = {
  CATALOG: 'e2e-session-fictive-catalogue',
  PREPARATION: 'e2e-session-fictive-preparation',
  // Réservée au test du changement de mot de passe.
  SUPPORT: 'e2e-session-fictive-support',
};

export const E2E_ADMIN = {
  email: 'e2e@example.com',
  name: 'Amina Test',
  password: 'Sirene2026',
};
