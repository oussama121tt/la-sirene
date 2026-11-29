import { cleanup, render, screen } from '@testing-library/react';
import { Footer } from './Footer';
import { SHOP_PHONE } from '../lib/shop';

afterEach(cleanup);

describe('Footer', () => {
  it('propose les liens de la boutique', () => {
    render(<Footer />);
    for (const label of [
      'Accueil',
      'Catégories',
      'Livraison et paiement',
      'Contact',
      'À propos',
    ]) {
      expect(screen.getByRole('link', { name: label })).toBeInTheDocument();
    }
  });

  it('appelle la boutique et rassure sur la livraison', () => {
    render(<Footer />);
    expect(
      screen.getByRole('link', { name: SHOP_PHONE }),
    ).toHaveAttribute('href', `tel:${SHOP_PHONE}`);
    expect(
      screen.getByText(
        'Livraison partout en Tunisie · Paiement à la livraison',
      ),
    ).toBeInTheDocument();
  });

  it('affiche l’année en cours', () => {
    render(<Footer />);
    expect(
      screen.getByText(
        new RegExp(`© ${new Date().getFullYear()} La Sirène`),
      ),
    ).toBeInTheDocument();
  });
});
