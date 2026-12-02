// Valeurs FICTIVES des tests de bout en bout, partagées par l'API de test et la
// boutique de test (le secret de rafraîchissement du cache doit être le même).
// apps/api/test/e2e-env.ts en garde une copie : un test vérifie qu'elles
// restent égales.
export const E2E_REVALIDATE_SECRET = 'e2e_secret_fictif_0123456789_abcdefghij';
export const E2E_API_URL = 'http://localhost:3001';
export const E2E_API_INTERNAL_URL = 'http://127.0.0.1:3001';
export const E2E_SITE_URL = 'http://localhost:3000';
