import { rmSync } from 'node:fs';

/** Efface les images envoyées pendant les tests (dossier de test seulement). */
export default function teardown() {
  rmSync(new URL('../../../storage/uploads-test', import.meta.url), {
    recursive: true,
    force: true,
  });
}
