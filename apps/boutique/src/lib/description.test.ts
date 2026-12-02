import { parseDescription } from './description';

describe('parseDescription', () => {
  it('sépare les paragraphes et lit les listes « - »', () => {
    expect(
      parseDescription(
        'Pour la pêche depuis la plage.\n\n- Trois brins\n- Porte-moulinet vissé\n\nFin.',
      ),
    ).toEqual([
      { type: 'paragraph', text: 'Pour la pêche depuis la plage.' },
      { type: 'list', items: ['Trois brins', 'Porte-moulinet vissé'] },
      { type: 'paragraph', text: 'Fin.' },
    ]);
  });

  it('une liste suit un paragraphe sans ligne vide', () => {
    expect(parseDescription('Atouts :\n- Léger\n- Solide')).toEqual([
      { type: 'paragraph', text: 'Atouts :' },
      { type: 'list', items: ['Léger', 'Solide'] },
    ]);
  });

  it('garde le HTML tel quel, comme du texte', () => {
    expect(parseDescription('<script>alert(1)</script> <b>gras</b>')).toEqual([
      { type: 'paragraph', text: '<script>alert(1)</script> <b>gras</b>' },
    ]);
  });

  it('est vide sans texte', () => {
    expect(parseDescription(null)).toEqual([]);
    expect(parseDescription('  \n\n ')).toEqual([]);
  });
});
