import { cleanup, render, screen } from '@testing-library/react';
import { SiteTabs } from './site-tabs';

const pathname = vi.fn();
vi.mock('next/navigation', () => ({ usePathname: () => pathname() }));

const activeLinks = () =>
  screen
    .getAllByRole('link')
    .filter((link) => link.getAttribute('aria-current') === 'page')
    .map((link) => link.textContent);

describe('SiteTabs', () => {
  afterEach(cleanup);

  it('ne propose que des pages qui existent', () => {
    pathname.mockReturnValue('/');
    render(<SiteTabs />);
    expect(
      screen.getAllByRole('link').map((link) => link.getAttribute('href')),
    ).toEqual([
      '/',
      '/categories',
      '/promos',
      '/livraison-paiement',
      '/contact',
      '/a-propos',
    ]);
  });

  it.each([
    ['/', 'Accueil'],
    ['/categories', 'Catégories'],
    ['/categorie/leurres', 'Catégories'],
    ['/promos', 'Promos'],
    ['/livraison-paiement', 'Livraison et paiement'],
    ['/contact', 'Contact'],
    ['/a-propos', 'À propos'],
  ])('sur %s, seul « %s » est actif', (path, label) => {
    pathname.mockReturnValue(path);
    render(<SiteTabs />);
    expect(activeLinks()).toEqual([label]);
    expect(screen.getAllByTestId('active-tab')).toHaveLength(1);
  });

  it.each(['/recherche', '/produit/turlutte', '/panier'])(
    'sur %s, aucun onglet n’est actif',
    (path) => {
      pathname.mockReturnValue(path);
      render(<SiteTabs />);
      expect(activeLinks()).toEqual([]);
    },
  );
});
