// Charge .env.test, et refuse toute base dont le nom ne finit pas par « _test ».
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseEnv } from 'node:util';

export function loadTestEnv(): Record<string, string> {
  const file = resolve(import.meta.dirname, '../.env.test');
  if (!existsSync(file)) {
    throw new Error(
      'apps/api/.env.test manquant : copier .env.test.example et adapter.',
    );
  }
  const env = parseEnv(readFileSync(file, 'utf8')) as Record<string, string>;
  const database = URL.parse(env.DATABASE_URL ?? '')?.pathname.slice(1);
  if (!database?.endsWith('_test')) {
    throw new Error(
      'Tests refusés : le nom de la base de .env.test doit finir par « _test ».',
    );
  }
  return { ...env, NODE_ENV: 'test' };
}
