// pnpm dev : le worker suit la compilation de l'API (nest start --watch compile
// aussi dist/worker.js). On attend le premier build, puis on relance le worker
// à chaque changement du fichier compilé.
import { existsSync } from 'node:fs';
import { spawn } from 'node:child_process';

const entry = new URL('../dist/worker.js', import.meta.url);
while (!existsSync(entry)) {
  await new Promise((resolve) => setTimeout(resolve, 500));
}
const child = spawn(
  process.execPath,
  ['--watch', '--watch-path=dist', 'dist/worker.js'],
  { cwd: new URL('..', import.meta.url), stdio: 'inherit' },
);
child.on('exit', (code) => process.exit(code ?? 0));
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => child.kill(signal));
}
