// Le texte du conseiller n'est jamais interprété comme du HTML : seules trois
// syntaxes sont reconnues, et les liens sont limités aux pages du site et au
// téléphone.

export type ChatSegment =
  | { type: 'text'; text: string }
  | { type: 'bold'; text: string }
  | { type: 'link'; text: string; href: string };

export type ChatBlock =
  | { type: 'paragraph'; segments: ChatSegment[] }
  | { type: 'list'; items: ChatSegment[][] };

const LINK = /^\[([^\]\n]+)\]\(([^)\s]+)\)/;
const BULLET = /^[-•](?:\s|$)/;

/** Seuls les liens internes et les numéros de téléphone sont acceptés. */
function safeHref(href: string): string | null {
  if (href.startsWith('tel:')) {
    return href;
  }
  if (href.startsWith('/') && !href.startsWith('//')) {
    return href;
  }
  return null;
}

function pushSegment(segments: ChatSegment[], segment: ChatSegment) {
  const last = segments[segments.length - 1];
  if (segment.type === 'text' && last?.type === 'text') {
    last.text += segment.text;
    return;
  }
  segments.push(segment);
}

function parseInline(line: string): ChatSegment[] {
  const segments: ChatSegment[] = [];
  let text = '';
  let index = 0;

  const flush = () => {
    if (text !== '') {
      pushSegment(segments, { type: 'text', text });
      text = '';
    }
  };

  while (index < line.length) {
    if (line.startsWith('**', index)) {
      const end = line.indexOf('**', index + 2);
      if (end > index + 2) {
        flush();
        pushSegment(segments, {
          type: 'bold',
          text: line.slice(index + 2, end),
        });
        index = end + 2;
        continue;
      }
      // Marqueur non fermé : il reste visible tel quel.
      text += '**';
      index += 2;
      continue;
    }

    if (line[index] === '[') {
      const match = LINK.exec(line.slice(index));
      if (match) {
        const href = safeHref(match[2]);
        if (href) {
          flush();
          pushSegment(segments, {
            type: 'link',
            text: match[1],
            href,
          });
        } else {
          // Protocole dangereux : toute la syntaxe reste du texte.
          text += match[0];
        }
        index += match[0].length;
        continue;
      }
    }

    text += line[index];
    index += 1;
  }

  flush();
  return segments;
}

/**
 * Découpe un message en paragraphes et listes. Le gras `**texte**` et les
 * liens `[texte](/adresse)` ou `[texte](tel:+216…)` sont les seules mises en
 * forme reconnues ; tout le reste s'affiche littéralement.
 */
export function parseChatText(text: string): ChatBlock[] {
  const blocks: ChatBlock[] = [];
  let paragraph: string[] = [];
  let list: ChatSegment[][] | null = null;

  const flushParagraph = () => {
    if (paragraph.length > 0) {
      blocks.push({
        type: 'paragraph',
        segments: parseInline(paragraph.join(' ')),
      });
      paragraph = [];
    }
  };

  const flushList = () => {
    if (list) {
      blocks.push({ type: 'list', items: list });
      list = null;
    }
  };

  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();

    if (line === '') {
      flushParagraph();
      flushList();
      continue;
    }

    if (BULLET.test(line)) {
      flushParagraph();
      list ??= [];
      list.push(parseInline(line.slice(1).trimStart()));
      continue;
    }

    flushList();
    paragraph.push(line);
  }

  flushParagraph();
  flushList();
  return blocks;
}

const TIME = new Intl.DateTimeFormat('fr-FR', {
  timeZone: 'Africa/Tunis',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

/** Heure discrète d'un message, en heure de Tunis. */
export function formatChatTime(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? '' : TIME.format(date);
}
