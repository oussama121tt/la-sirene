import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { MenuUniverse } from '../lib/menu';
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

  describe('avec des univers', () => {
    const UNIVERSES: MenuUniverse[] = [
      {
        name: 'Pêche',
        slug: 'peche',
        families: [
          {
            name: 'Leurres',
            slug: 'leurres',
            children: [{ name: 'Turluttes', slug: 'turluttes' }],
          },
        ],
        techniques: [{ name: 'Spinning', slug: 'spinning', image: null }],
      },
      {
        name: 'Camping',
        slug: 'camping',
        families: [{ name: 'Tentes', slug: 'tentes', children: [] }],
        techniques: [],
      },
    ];

    it('place les univers avant les autres onglets', () => {
      pathname.mockReturnValue('/');
      render(<SiteTabs universes={UNIVERSES} />);
      expect(
        screen
          .getAllByRole('link')
          .slice(0, 3)
          .map((link) => link.getAttribute('href')),
      ).toEqual(['/univers/peche', '/univers/camping', '/']);
    });

    it('l’univers de la page est l’onglet actif', () => {
      pathname.mockReturnValue('/univers/camping');
      render(<SiteTabs universes={UNIVERSES} />);
      expect(activeLinks()).toEqual(['Camping']);
    });

    it('déplie les familles d’un univers, se referme à Échap', () => {
      pathname.mockReturnValue('/');
      render(<SiteTabs universes={UNIVERSES} />);
      const button = screen.getByRole('button', {
        name: 'Familles de l’univers Pêche',
      });
      expect(button).toHaveAttribute('aria-expanded', 'false');
      fireEvent.click(button);
      expect(button).toHaveAttribute('aria-expanded', 'true');
      expect(screen.getByRole('link', { name: 'Turluttes' })).toHaveAttribute(
        'href',
        '/categorie/turluttes',
      );
      expect(
        screen.getByRole('link', { name: 'Spinning' }),
      ).toBeInTheDocument();
      fireEvent.keyDown(document, { key: 'Escape' });
      expect(button).toHaveAttribute('aria-expanded', 'false');
      expect(screen.queryByRole('link', { name: 'Turluttes' })).toBeNull();
    });
  });
});
