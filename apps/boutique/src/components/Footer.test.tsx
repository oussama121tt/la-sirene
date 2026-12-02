import { cleanup, render, screen } from '@testing-library/react';
import { Footer } from './Footer';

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
    render(<Footer shop={{ name: 'La Sirène', phone: '+21622345678' }} />);
    expect(
      screen.getByRole('link', { name: '+216 22 345 678' }),
    ).toHaveAttribute('href', 'tel:+21622345678');
    expect(
      screen.getByText(
        'Livraison partout en Tunisie · Paiement à la livraison',
      ),
    ).toBeInTheDocument();
  });

  it('affiche l’année en cours', () => {
    render(<Footer />);
    expect(
      screen.getByText(new RegExp(`© ${new Date().getFullYear()} La Sirène`)),
    ).toBeInTheDocument();
  });

  it('masque ce qui n’est pas renseigné', () => {
    render(<Footer shop={{ name: 'La Sirène', phone: null }} />);
    expect(screen.queryByRole('link', { name: /^\+216/ })).toBeNull();
    expect(screen.queryByText('Une question ?')).toBeNull();
  });

  it('affiche l’adresse, les horaires et le nom saisis par l’administrateur', () => {
    render(
      <Footer
        shop={{
          name: 'Pêche Express',
          phone: null,
          address: 'Rue du Port, Sfax',
          hours: 'Lun–Sam 9 h – 18 h',
        }}
      />,
    );
    expect(screen.getByText('Rue du Port, Sfax')).toBeInTheDocument();
    expect(screen.getByText('Lun–Sam 9 h – 18 h')).toBeInTheDocument();
    expect(screen.getByText(/Pêche Express/)).toBeInTheDocument();
  });
});
