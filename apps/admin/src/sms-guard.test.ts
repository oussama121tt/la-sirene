// Aucun SMS, nulle part (voir CLAUDE.md et docs/journal-session.md) : le
// compte client est passé du téléphone au couple e-mail + mot de passe.
// Ce test échoue si le mot « SMS » reste dans un texte visible de
// l'administration, hors commentaires de code et fichiers de test.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(__dirname);
const SOURCE_EXT = /\.(tsx?|jsx?)$/;
const EXCLUDED = /\.test\.[jt]sx?$/;

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) return files(path);
    return SOURCE_EXT.test(path) && !EXCLUDED.test(path) ? [path] : [];
  });
}

/** Retire les commentaires `//` et `/* *\/` (approximatif, mais suffisant :
 * aucun fichier source ici ne met « SMS » dans une chaîne multi-lignes). */
function stripComments(code: string): string {
  return code
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/.*$/gm, '');
}

describe('aucune mention de SMS dans un texte visible', () => {
  it('ne reste nulle part dans apps/admin/src (hors commentaires et tests)', () => {
    const offenders = files(ROOT)
      .map((path) => ({ path, code: stripComments(readFileSync(path, 'utf8')) }))
      .filter(({ code }) => /\bSMS\b/.test(code));

    expect(offenders.map((o) => o.path)).toEqual([]);
  });
});
