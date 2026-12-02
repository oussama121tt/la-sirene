// Réinitialise uniquement une base locale de développement.
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { assertLocalDevelopment } from './demo-guard.js';

if (existsSync('.env')) process.loadEnvFile('.env');
assertLocalDevelopment(process.env);

function run(args: string[]) {
  execFileSync('pnpm', args, {
    cwd: process.cwd(),
    stdio: 'inherit',
    shell: process.platform === 'win32',
    env: process.env,
  });
}

run(['exec', 'prisma', 'migrate', 'reset', '--force']);
run(['--filter', 'api', 'db:seed']);
run(['--filter', 'api', 'db:demo-reset']);
run(['--filter', 'api', 'search:reindex']);
