// Démarre l'API compilée sur la base de bout en bout (« _e2e »), préparée par
// e2e-prepare.ts. Node seul, sans tsx : celui-ci chargerait deux exemplaires
// de NestJS.
import { readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';

const env = parseEnv(
  readFileSync(new URL('../.env.e2e', import.meta.url), 'utf8'),
);
if (
  !URL.parse(env.DATABASE_URL ?? '')?.pathname.endsWith('_e2e') ||
  env.MEILI_INDEX !== 'products_e2e'
) {
  throw new Error(
    'Refusé : la base et l’index doivent être ceux de bout en bout.',
  );
}
// .env.e2e l'emporte sur tout ce que le terminal pourrait définir.
Object.assign(process.env, env, {
  NODE_ENV: 'test',
  // Le traitement de la boîte d'envoi de la recherche tourne comme en vrai.
  SEARCH_AUTORUN: '1',
  THROTTLE_LIMIT: '10000',
  USER_THROTTLE_LIMIT: '10000',
  ADMIN_IP_THROTTLE_LIMIT: '20000',
});
await import('../dist/main.js');
