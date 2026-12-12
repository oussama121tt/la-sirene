// Pages légales : du Markdown simple vers des blocs de texte brut. Rien n'est
// jamais renvoyé comme HTML : la boutique affiche ces blocs en texte, donc un
// texte saisi par l'administrateur ne peut pas injecter de balise.

export type Inline = { text: string; bold?: true };
export type Block =
  | { type: 'h3'; text: string }
  | { type: 'p'; inline: Inline[] }
  | { type: 'ul' | 'ol'; items: Inline[][] }
  | { type: 'table'; head: string[]; rows: string[][] };
export interface LegalPage {
  title: string;
  blocks: Block[];
}

/** Valeurs des champs entre crochets ; absent ou vide = ligne masquée. */
export type Fields = Record<string, string | null | undefined>;

const PLACEHOLDER = /\[([^\]\n]+)\]/g;

/**
 * Remplace les champs connus. Une ligne qui contient un champ connu resté
 * vide disparaît entièrement ; les crochets inconnus restent du texte.
 */
export function fillLine(line: string, fields: Fields): string | null {
  let missing = false;
  const filled = line.replace(PLACEHOLDER, (whole, name: string) => {
    if (!(name in fields)) return whole;
    const value = fields[name]?.trim();
    if (!value) {
      missing = true;
      return whole;
    }
    return value;
  });
  return missing ? null : filled;
}

export function inline(text: string): Inline[] {
  return text
    .split(/(\*\*[^*]+\*\*)/g)
    .filter((part) => part !== '')
    .map((part) =>
      part.startsWith('**') && part.endsWith('**') && part.length > 4
        ? { text: part.slice(2, -2), bold: true as const }
        : { text: part },
    );
}

const cells = (line: string) =>
  line
    .trim()
    .replace(/^\||\|$/g, '')
    .split('|')
    .map((cell) => cell.trim());

export function renderLegal(markdown: string, fields: Fields): LegalPage {
  const lines = markdown
    .replace(/\r\n/g, '\n')
    .split('\n')
    .flatMap((line) => {
      const filled = fillLine(line, fields);
      return filled === null ? [] : [filled];
    });

  let title = '';
  const blocks: Block[] = [];
  let paragraph: string[] = [];
  const flush = () => {
    if (paragraph.length > 0) {
      blocks.push({ type: 'p', inline: inline(paragraph.join(' ')) });
      paragraph = [];
    }
  };

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i].trimEnd();
    if (line.trim() === '') {
      flush();
    } else if (/^##\s+/.test(line) && !line.startsWith('###')) {
      flush();
      if (!title) title = line.replace(/^##\s+/, '').trim();
    } else if (/^###\s+/.test(line)) {
      flush();
      blocks.push({ type: 'h3', text: line.replace(/^###\s+/, '').trim() });
    } else if (/^\s*[-*]\s+/.test(line) || /^\s*\d+\.\s+/.test(line)) {
      flush();
      const ordered = /^\s*\d+\.\s+/.test(line);
      const marker = ordered ? /^\s*\d+\.\s+/ : /^\s*[-*]\s+/;
      const items: Inline[][] = [];
      while (i < lines.length && marker.test(lines[i])) {
        items.push(inline(lines[i].replace(marker, '').trim()));
        i += 1;
      }
      i -= 1;
      blocks.push({ type: ordered ? 'ol' : 'ul', items });
    } else if (line.trim().startsWith('|')) {
      flush();
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        rows.push(cells(lines[i]));
        i += 1;
      }
      i -= 1;
      const [head, , ...body] = rows;
      if (head) blocks.push({ type: 'table', head, rows: body });
    } else {
      paragraph.push(line.trim());
    }
  }
  flush();

  // Un titre de section sans rien dessous (tout masqué) disparaît aussi.
  const kept = blocks.filter(
    (block, index) =>
      block.type !== 'h3' ||
      (blocks[index + 1] !== undefined && blocks[index + 1].type !== 'h3'),
  );
  return { title, blocks: kept };
}
