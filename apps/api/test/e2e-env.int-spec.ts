// Les tests de bout en bout ne peuvent viser que leur base et leur index.
import { readFileSync } from 'node:fs';
import {
  assertE2eEnv,
  E2E_INDEX,
  E2E_REVALIDATE_SECRET,
  loadE2eEnv,
} from './e2e-env.js';

const GOOD = {
  NODE_ENV: 'test',
  DATABASE_URL: 'postgresql://u:p@127.0.0.1:5432/peche_e2e',
  MEILI_INDEX: E2E_INDEX,
  UPLOAD_DIR: '../../storage/uploads-e2e',
};

describe('configuration des tests de bout en bout', () => {
  it('est dérivée de .env.test, sans toucher la base de développement', () => {
    const env = loadE2eEnv();
    expect(new URL(env.DATABASE_URL).pathname).toMatch(/_e2e$/);
    expect(env.DATABASE_URL).not.toMatch(/\/peche$/);
    expect(env.DATABASE_URL).not.toMatch(/_test$/);
    expect(env.MEILI_INDEX).toBe('products_e2e');
    expect(env.UPLOAD_DIR).toMatch(/-e2e$/);
  });

  it('partage son secret avec la boutique de test', () => {
    const shared = readFileSync(
      new URL('../../../packages/config/e2e-env.ts', import.meta.url),
      'utf8',
    );
    expect(shared).toContain(`'${E2E_REVALIDATE_SECRET}'`);
  });

  it('accepte une base locale « _e2e »', () => {
    expect(() => assertE2eEnv(GOOD)).not.toThrow();
  });

  it.each([
    ['la production', { NODE_ENV: 'production' }],
    [
      'une base distante',
      { DATABASE_URL: 'postgresql://u:p@db.exemple.invalid:5432/peche_e2e' },
    ],
    [
      'un hôte détourné',
      {
        DATABASE_URL:
          'postgresql://u:p@localhost:5432/peche_e2e?host=db.exemple.invalid',
      },
    ],
    [
      'la base de développement',
      { DATABASE_URL: 'postgresql://u:p@127.0.0.1:5432/peche' },
    ],
    [
      'la base des tests d’intégration',
      { DATABASE_URL: 'postgresql://u:p@127.0.0.1:5432/peche_test' },
    ],
    ['l’index de développement', { MEILI_INDEX: 'products' }],
    ['des images de développement', { UPLOAD_DIR: '../../storage/uploads' }],
  ])('refuse %s', (_, change) => {
    expect(() => assertE2eEnv({ ...GOOD, ...change })).toThrow();
  });
});
