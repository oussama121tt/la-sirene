import { cleanup, render, screen } from '@testing-library/react';
import { EmptyCart } from './EmptyCart';

afterEach(cleanup);

describe('EmptyCart', () => {
  it('explique le panier vide et propose le catalogue', () => {
    render(<EmptyCart />);
    expect(
      screen.getByRole('heading', { name: 'Votre panier est vide' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Découvrez nos cannes, moulinets et leurres.'),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Voir les produits' }),
    ).toHaveAttribute('href', '/');
  });

  it('affiche une icône décorative', () => {
    const { container } = render(<EmptyCart />);
    expect(container.querySelector('svg')).toHaveAttribute(
      'aria-hidden',
      'true',
    );
  });
});
