import { cleanup, render, screen } from '@testing-library/react';
import { BottomNav } from './bottom-nav';

const pathname = vi.fn();
vi.mock('next/navigation', () => ({ usePathname: () => pathname() }));

describe('BottomNav', () => {
  afterEach(cleanup);

  it.each([
    ['/', 'Accueil'],
    ['/categories', 'Catégories'],
    ['/panier/validation', 'Panier'],
    // Une liste de catégorie garde l'onglet « Catégories ».
    ['/categorie/leurres', 'Catégories'],
    ['/categorie/turluttes', 'Catégories'],
  ])('sur %s, seul « %s » est actif', (path, label) => {
    pathname.mockReturnValue(path);
    render(<BottomNav />);

    const active = screen
      .getAllByRole('link')
      .filter((link) => link.getAttribute('aria-current') === 'page');
    expect(active.map((link) => link.textContent)).toEqual([label]);
  });

  it.each(['/promos', '/recherche', '/marque/akami', '/contact'])(
    'sur %s, aucun onglet n’est actif',
    (path) => {
      pathname.mockReturnValue(path);
      render(<BottomNav />);
      const active = screen
        .getAllByRole('link')
        .filter((link) => link.getAttribute('aria-current') === 'page');
      expect(active).toEqual([]);
    },
  );

  it('propose quatre onglets, sans « Conseiller »', () => {
    pathname.mockReturnValue('/');
    render(<BottomNav />);
    expect(screen.getAllByRole('link').map((l) => l.textContent)).toEqual([
      'Accueil',
      'Catégories',
      'Panier',
      'Compte',
    ]);
  });
});
