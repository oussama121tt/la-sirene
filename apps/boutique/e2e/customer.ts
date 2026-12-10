// Compte fictif, recréé dans la base de TEST à chaque lancement : numéro
// jamais utilisé ailleurs dans les specs e2e (voir e2e/comptes évités).
export const SESSION_FILE = 'e2e/.auth/customer.json';

export const E2E_CUSTOMER = {
  phone: '29990001',
  // Fixe en environnement de test (NODE_ENV=test), voir otp.service.ts.
  code: '123456',
};
