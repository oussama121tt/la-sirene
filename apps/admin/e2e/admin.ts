// Compte fictif, recréé dans la base de TEST à chaque lancement.
export const SESSION_FILE = 'e2e/.auth/admin.json';

/**
 * Sessions FICTIVES des autres rôles, créées dans la base de TEST : /login est
 * limité à 5 essais par minute.
 */
export const E2E_SESSIONS = {
  EMPLOYE: 'e2e-session-fictive-employe',
  // Réservée au test du changement de mot de passe.
  EMPLOYE_MOT_DE_PASSE: 'e2e-session-fictive-employe-mot-de-passe',
};

export const E2E_ADMIN = {
  email: 'e2e@example.com',
  name: 'Amina Test',
  password: 'Sirene2026',
};
