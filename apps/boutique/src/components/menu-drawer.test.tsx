import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { MenuData } from '../lib/menu';
import { ShopProvider } from './shop-provider';
import { MenuContent } from './menu-drawer';

afterEach(cleanup);

const MENU: MenuData = {
  techniques: [
    {
      name: 'Spinning',
      slug: 'spinning',
      image: { '400': 'http://api/s.webp' },
    },
    { name: 'Jigging', slug: 'jigging', image: null },
  ],
  families: [
    {
      name: 'Leurres',
      slug: 'leurres',
      children: [{ name: 'Turluttes', slug: 'turluttes' }],
    },
    { name: 'Cannes', slug: 'cannes', children: [] },
  ],
  brands: [{ name: 'Akami', slug: 'akami' }],
};

const withShop = (node: React.ReactNode) => (
  <ShopProvider value={{ name: 'La Sirène', phone: '+21622345678' }}>
    {node}
  </ShopProvider>
);

describe('contenu du tiroir', () => {
  it('liste techniques, familles, marques, promos, pages et appel', () => {
    render(withShop(<MenuContent menu={MENU} onNavigate={() => {}} />));
    const menu = screen.getByRole('navigation', { name: 'Menu' });
    expect(
      within(menu)
        .getAllByRole('heading')
        .map((heading) => heading.textContent),
    ).toEqual(['Techniques', 'Familles', 'Marques']);
    const href = (name: string | RegExp) =>
      within(menu).getByRole('link', { name }).getAttribute('href');
    expect(href('Spinning')).toBe('/categorie/spinning');
    expect(href('Cannes')).toBe('/categorie/cannes');
    expect(href('Akami')).toBe('/marque/akami');
    expect(href('Promos')).toBe('/promos');
    expect(href('Livraison et paiement')).toBe('/livraison-paiement');
    expect(href('Contact')).toBe('/contact');
    expect(href('À propos')).toBe('/a-propos');
    expect(href('Appeler')).toBe('tel:+21622345678');
  });

  it('déplie les sous-familles d’une famille, et seulement elle', () => {
    render(withShop(<MenuContent menu={MENU} onNavigate={() => {}} />));
    expect(
      screen.queryByRole('button', { name: 'Sous-familles de Cannes' }),
    ).toBeNull();
    const toggle = screen.getByRole('button', {
      name: 'Sous-familles de Leurres',
    });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('link', { name: 'Turluttes' })).toBeNull();

    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('link', { name: 'Turluttes' })).toHaveAttribute(
      'href',
      '/categorie/turluttes',
    );
    fireEvent.click(toggle);
    expect(screen.queryByRole('link', { name: 'Turluttes' })).toBeNull();
  });

  it('referme le tiroir quand on suit un lien', () => {
    const onNavigate = vi.fn();
    render(withShop(<MenuContent menu={MENU} onNavigate={onNavigate} />));
    fireEvent.click(screen.getByRole('link', { name: 'Contact' }));
    expect(onNavigate).toHaveBeenCalledTimes(1);
  });

  it('sans catalogue, garde les liens fixes', () => {
    render(withShop(<MenuContent menu={null} onNavigate={() => {}} />));
    expect(screen.queryByRole('heading')).toBeNull();
    for (const name of ['Promos', 'Contact', 'Appeler']) {
      expect(screen.getByRole('link', { name })).toBeInTheDocument();
    }
  });

  it('masque « Appeler » sans numéro dans les réglages', () => {
    render(<MenuContent menu={MENU} onNavigate={() => {}} />);
    expect(screen.queryByRole('link', { name: 'Appeler' })).toBeNull();
  });
});
