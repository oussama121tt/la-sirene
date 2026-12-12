// Génère src/legal/default-texts.ts à partir de docs/legal/*.md (la source).
// Usage : node scripts/legal-defaults.mjs          (écrit le fichier)
//         node scripts/legal-defaults.mjs --check  (échoue s'il est périmé)
import { readFileSync, writeFileSync } from 'node:fs';

const PAGES = {
  cgv: 'cgv.md',
  'mentions-legales': 'mentions-legales.md',
  confidentialite: 'confidentialite.md',
  cookies: 'cookies.md',
};
const NOTE = /^Modèle à faire relire par un juriste avant publication\.\s*$/m;

export function build() {
  const entries = Object.entries(PAGES).map(([key, file]) => {
    const text = readFileSync(
      new URL(`../../../docs/legal/${file}`, import.meta.url),
      'utf8',
    )
      .replace(/\r\n/g, '\n')
      .replace(NOTE, '')
      .trim();
    return `  ${JSON.stringify(key)}: ${JSON.stringify(text)},`;
  });
  return (
    '// GÉNÉRÉ par scripts/legal-defaults.mjs à partir de docs/legal/*.md : ne pas modifier ici.\n' +
    'export const DEFAULT_TEXTS: Record<string, string> = {\n' +
    entries.join('\n') +
    '\n};\n'
  );
}

if (process.argv[1]?.endsWith('legal-defaults.mjs')) {
  const target = new URL('../src/legal/default-texts.ts', import.meta.url);
  const next = build();
  if (process.argv.includes('--check')) {
    let current = '';
    try {
      current = readFileSync(target, 'utf8');
    } catch {}
    if (current !== next) {
      console.error(
        'default-texts.ts est périmé : node scripts/legal-defaults.mjs',
      );
      process.exit(1);
    }
  } else {
    writeFileSync(target, next);
  }
}
