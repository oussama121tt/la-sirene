import { formatChatTime, parseChatText } from './format';

describe('parseChatText', () => {
  it('sépare les paragraphes et les listes', () => {
    expect(
      parseChatText(
        'Bonjour\n\n- canne\n• moulinet\n\n**Fort** et [fiche](/produit/x).',
      ),
    ).toEqual([
      { type: 'paragraph', segments: [{ type: 'text', text: 'Bonjour' }] },
      {
        type: 'list',
        items: [
          [{ type: 'text', text: 'canne' }],
          [{ type: 'text', text: 'moulinet' }],
        ],
      },
      {
        type: 'paragraph',
        segments: [
          { type: 'bold', text: 'Fort' },
          { type: 'text', text: ' et ' },
          { type: 'link', text: 'fiche', href: '/produit/x' },
          { type: 'text', text: '.' },
        ],
      },
    ]);
  });

  it('affiche le HTML comme du texte', () => {
    expect(parseChatText('<script>alert("x")</script>')).toEqual([
      {
        type: 'paragraph',
        segments: [{ type: 'text', text: '<script>alert("x")</script>' }],
      },
    ]);
  });

  it('refuse les liens javascript, http et protocol-relative', () => {
    for (const text of [
      '[ici](javascript:alert(1))',
      '[ailleurs](http://evil.example)',
      '[domaine](//evil.com)',
    ]) {
      expect(parseChatText(text)).toEqual([
        { type: 'paragraph', segments: [{ type: 'text', text }] },
      ]);
    }
  });

  it('accepte un lien interne et un lien téléphone', () => {
    expect(
      parseChatText('[Canne](/produit/canne) ou [appeler](tel:+21622345678)'),
    ).toEqual([
      {
        type: 'paragraph',
        segments: [
          { type: 'link', text: 'Canne', href: '/produit/canne' },
          { type: 'text', text: ' ou ' },
          { type: 'link', text: 'appeler', href: 'tel:+21622345678' },
        ],
      },
    ]);
  });

  it('laisse visibles les marqueurs de gras mal fermés', () => {
    expect(parseChatText('**gras **suite**')).toEqual([
      {
        type: 'paragraph',
        segments: [
          { type: 'bold', text: 'gras ' },
          { type: 'text', text: 'suite**' },
        ],
      },
    ]);
    expect(parseChatText('**important')).toEqual([
      { type: 'paragraph', segments: [{ type: 'text', text: '**important' }] },
    ]);
  });

  it('ne confond pas un nombre négatif avec une liste', () => {
    expect(parseChatText('-5 degrés')).toEqual([
      { type: 'paragraph', segments: [{ type: 'text', text: '-5 degrés' }] },
    ]);
  });

  it('garde un texte très long sans espace', () => {
    const long = 'a'.repeat(5000);
    expect(parseChatText(long)).toEqual([
      { type: 'paragraph', segments: [{ type: 'text', text: long }] },
    ]);
  });

  it('renvoie aucun bloc pour un texte vide', () => {
    expect(parseChatText('')).toEqual([]);
  });
});

describe('formatChatTime', () => {
  it('affiche l’heure de Tunis', () => {
    expect(formatChatTime('2026-12-02T09:30:00Z')).toBe('10:30');
    expect(formatChatTime('pas une date')).toBe('');
  });
});
