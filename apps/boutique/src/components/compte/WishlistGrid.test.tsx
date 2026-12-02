import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { WishlistGrid } from './WishlistGrid';
import type { WishlistItem } from './types';

afterEach(cleanup);

const ITEMS: WishlistItem[] = [
  {
    id: 'envie-1',
    addedAt: '2026-12-01T09:00:00Z',
    href: '/produits/canne',
    name: 'Canne Horizon 4,20 m',
    price: '189.900',
    stockStatus: 'IN_STOCK',
  },
  {
    id: 'envie-2',
    addedAt: '2026-12-02T09:00:00Z',
    href: '/produits/moulinet',
    name: 'Moulinet mer 6000',
    price: '249.900',
    stockStatus: 'LOW_STOCK',
  },
];

describe('WishlistGrid', () => {
  it('affiche l’état vide avec un lien vers l’accueil', () => {
    render(<WishlistGrid items={[]} onRemove={vi.fn()} />);

    expect(
      screen.getByText('Votre liste d’envies est vide'),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Découvrir les produits' }),
    ).toHaveAttribute('href', '/');
  });

  it('rend les cartes produit et retire un élément', () => {
    const onRemove = vi.fn();
    render(<WishlistGrid items={ITEMS} onRemove={onRemove} />);

    expect(screen.getByText('Canne Horizon 4,20 m')).toBeInTheDocument();
    expect(screen.getByText('Moulinet mer 6000')).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Retirer Moulinet mer 6000 de ma liste d’envies',
      }),
    );
    expect(onRemove).toHaveBeenCalledWith('envie-2');
  });
});
