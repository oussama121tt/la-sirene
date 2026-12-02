// La description d'un produit est du texte : paragraphes séparés par une ligne
// vide, et listes dont chaque ligne commence par « - ». Rien n'est jamais
// interprété comme du HTML : le résultat est rendu en éléments React.

export type DescriptionBlock =
  { type: 'paragraph'; text: string } | { type: 'list'; items: string[] };

export function parseDescription(
  text: string | null | undefined,
): DescriptionBlock[] {
  if (!text) return [];
  const blocks: DescriptionBlock[] = [];
  for (const chunk of text.replaceAll('\r\n', '\n').split(/\n{2,}/)) {
    let list: string[] | null = null;
    let paragraph: string[] = [];
    const flush = () => {
      if (paragraph.length) {
        blocks.push({ type: 'paragraph', text: paragraph.join(' ') });
        paragraph = [];
      }
    };
    for (const raw of chunk.split('\n')) {
      const line = raw.trim();
      if (!line) continue;
      const item = /^-\s+(.*)$/.exec(line);
      if (item) {
        flush();
        list ??= [];
        list.push(item[1]);
      } else {
        if (list) {
          blocks.push({ type: 'list', items: list });
          list = null;
        }
        paragraph.push(line);
      }
    }
    flush();
    if (list) blocks.push({ type: 'list', items: list });
  }
  return blocks;
}
