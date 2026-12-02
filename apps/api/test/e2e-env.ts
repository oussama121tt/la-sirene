// Configuration des tests de bout en bout : une base (« <nom>_e2e ») et un
// index Meilisearch (« products_e2e ») à eux, recréés à chaque exécution. Ils
// ne touchent jamais à la base de développement, ni à celle des tests
// d'intégration (« _test »).
import { assertLocalDevelopment } from '../prisma/demo-guard.js';
import { loadTestEnv } from './test-env.js';

export const E2E_INDEX = 'products_e2e';
export const E2E_UPLOADS = '../../storage/uploads-e2e';
/** Fictif : la boutique de test et l'API de test le partagent. */
export const E2E_REVALIDATE_SECRET = 'e2e_secret_fictif_0123456789_abcdefghij';

/**
 * La même garde que db:dev-reset (jamais en production, jamais sur une base
 * distante), plus des noms qui désignent des données jetables.
 */
export function assertE2eEnv(env: Record<string, string | undefined>) {
  assertLocalDevelopment(env as NodeJS.ProcessEnv);
  const database = URL.parse(env.DATABASE_URL ?? '')?.pathname.slice(1);
  if (!database?.endsWith('_e2e')) {
    throw new Error(
      'Tests refusés : la base de bout en bout doit finir par « _e2e ».',
    );
  }
  if (env.MEILI_INDEX !== E2E_INDEX) {
    throw new Error(
      `Tests refusés : l'index de bout en bout doit être « ${E2E_INDEX} ».`,
    );
  }
  if (!env.UPLOAD_DIR?.endsWith('-e2e')) {
    throw new Error('Tests refusés : UPLOAD_DIR doit finir par « -e2e ».');
  }
}

/** Dérivée de .env.test (ou de la CI) : rien à préparer à la main. */
export function loadE2eEnv(): Record<string, string> {
  const base = loadTestEnv();
  const url = new URL(base.DATABASE_URL);
  url.pathname = `/${decodeURIComponent(url.pathname.slice(1)).replace(/_test$/, '_e2e')}`;
  const env = {
    ...base,
    DATABASE_URL: url.href,
    MEILI_INDEX: E2E_INDEX,
    UPLOAD_DIR: E2E_UPLOADS,
    REVALIDATE_SECRET: E2E_REVALIDATE_SECRET,
    NODE_ENV: 'test',
  };
  assertE2eEnv(env);
  return env;
}
