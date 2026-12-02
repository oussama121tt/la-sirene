// db:dev-reset efface la base : il doit refuser avant de toucher à quoi que ce
// soit. Les cas visent la base de test ou un hôte inexistant, par prudence.
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';

const tsx = join(
  dirname(createRequire(import.meta.url).resolve('tsx/package.json')),
  'dist/cli.mjs',
);

function run(env: Record<string, string>) {
  return spawnSync(process.execPath, [tsx, 'prisma/dev-reset.ts'], {
    cwd: resolve(import.meta.dirname, '..'),
    env: { ...process.env, ...env },
    encoding: 'utf8',
    timeout: 60_000,
  });
}

describe('db:dev-reset', () => {
  it('refuse en production', () => {
    const result = run({ NODE_ENV: 'production' });
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain('jamais en production');
    expect(result.stdout).not.toMatch(/migrate|reset/i);
  }, 60_000);

  it.each([
    'postgresql://u:p@db.exemple.invalid:5432/peche',
    'postgresql://u:p@localhost:5432/peche?host=db.exemple.invalid',
  ])(
    'refuse une base distante : %s',
    (DATABASE_URL) => {
      const result = run({ NODE_ENV: 'development', DATABASE_URL });
      expect(result.status).not.toBe(0);
      expect(result.stderr).toContain('n’est pas locale');
      expect(result.stdout).not.toMatch(/migrate|reset/i);
    },
    60_000,
  );
});
