// Démarre l'API compilée sur la base de TEST. Node seul, sans tsx : celui-ci
// chargerait deux exemplaires de NestJS.
import { readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';

const env = parseEnv(
  readFileSync(new URL('../.env.test', import.meta.url), 'utf8'),
);
if (!URL.parse(env.DATABASE_URL ?? '')?.pathname.endsWith('_test')) {
  throw new Error('Refusé : la base de .env.test doit finir par « _test ».');
}
// .env.test l'emporte sur tout ce que le terminal pourrait définir.
Object.assign(process.env, env, {
  NODE_ENV: 'test',
  THROTTLE_LIMIT: '10000',
  USER_THROTTLE_LIMIT: '10000',
  ADMIN_IP_THROTTLE_LIMIT: '20000',
});
await import('../dist/main.js');
