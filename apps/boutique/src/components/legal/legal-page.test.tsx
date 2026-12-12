import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { LegalData } from '../../lib/api/types';
import { LegalPage } from './legal-page';

const page: LegalData = {
  title: 'Cookies – La Sirène',
  blocks: [
    { type: 'h3', text: 'Les éléments' },
    {
      type: 'p',
      inline: [
        { text: 'Du ' },
        { text: 'gras', bold: true },
        { text: ' et <script>alert(1)</script>.' },
      ],
    },
    { type: 'ul', items: [[{ text: 'un' }], [{ text: 'deux' }]] },
    {
      type: 'table',
      head: ['Élément', 'Durée', 'Rôle'],
      rows: [['panier', 'Jusqu’à son effacement', 'Garder le panier']],
    },
  ],
};

describe('LegalPage', () => {
  it('affiche le titre, les intitulés, les listes et le tableau en cartes', () => {
    render(<LegalPage page={page} />);
    expect(
      screen.getByRole('heading', { level: 1, name: 'Cookies – La Sirène' }),
    ).toBeTruthy();
    expect(
      screen.getByRole('heading', { level: 2, name: 'Les éléments' }),
    ).toBeTruthy();
    expect(screen.getAllByRole('listitem').length).toBeGreaterThanOrEqual(3);
    expect(screen.getByText('gras').tagName).toBe('STRONG');
    const card = screen.getByText('panier').closest('li') as HTMLElement;
    expect(within(card).getByText('Durée')).toBeTruthy();
    expect(within(card).getByText('Jusqu’à son effacement')).toBeTruthy();
    expect(document.querySelector('table')).toBeNull();
  });

  it('le HTML reste du texte : aucune balise injectée', () => {
    const { container } = render(<LegalPage page={page} />);
    expect(container.querySelector('script')).toBeNull();
    expect(container.textContent).toContain('<script>alert(1)</script>');
  });
});
