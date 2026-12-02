import { cleanup, render, screen } from '@testing-library/react';
import { OrderConfirmation } from './OrderConfirmation';

afterEach(cleanup);

describe('OrderConfirmation', () => {
  it('affiche le numéro, le téléphone et « Continuer mes achats »', () => {
    render(<OrderConfirmation orderNumber="CMD-2026-0042" phone="22345678" />);

    expect(
      screen.getByRole('heading', {
        name: 'Merci, votre commande est enregistrée',
      }),
    ).toBeInTheDocument();
    expect(screen.getByText('Commande n° CMD-2026-0042')).toBeInTheDocument();
    expect(
      screen.getByText(
        'Nous vous appellerons au +216 22 345 678 pour confirmer la livraison.',
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Continuer mes achats' }),
    ).toHaveAttribute('href', '/');
  });

  it('n’a plus de suivi public ni de SMS', () => {
    render(<OrderConfirmation orderNumber="42" phone="22345678" />);
    expect(screen.queryByRole('link', { name: /Suivre/ })).toBeNull();
    expect(screen.queryByText(/SMS/)).toBeNull();
  });

  it('annonce l’e-mail seulement si le client en a donné un', () => {
    const { rerender } = render(
      <OrderConfirmation orderNumber="42" phone="22345678" />,
    );
    expect(screen.queryByText(/e-mail de confirmation/)).toBeNull();
    rerender(
      <OrderConfirmation
        orderNumber="42"
        phone="22345678"
        email="client@example.com"
      />,
    );
    expect(screen.getByText(/e-mail de confirmation/)).toHaveTextContent(
      'client@example.com',
    );
  });

  it('propose de créer un compte, avec l’e-mail prérempli', () => {
    const { rerender } = render(
      <OrderConfirmation
        orderNumber="42"
        phone="22345678"
        email="a+b@example.com"
      />,
    );
    expect(
      screen.getByRole('link', {
        name: 'Créer un compte pour retrouver vos commandes',
      }),
    ).toHaveAttribute('href', '/inscription?email=a%2Bb%40example.com');
    rerender(<OrderConfirmation orderNumber="42" phone="22345678" />);
    expect(
      screen.getByRole('link', {
        name: 'Créer un compte pour retrouver vos commandes',
      }),
    ).toHaveAttribute('href', '/inscription');
    // Déjà connecté : pas de proposition.
    rerender(<OrderConfirmation orderNumber="42" phone="22345678" loggedIn />);
    expect(screen.queryByRole('link', { name: /Créer un compte/ })).toBeNull();
  });

  it('affiche une coche décorative animée', () => {
    const { container } = render(
      <OrderConfirmation orderNumber="42" phone="22345678" />,
    );
    const circle = container.querySelector('.commande-check-pop');
    expect(circle).not.toBeNull();
    expect(circle?.querySelector('svg')).toHaveAttribute(
      'aria-hidden',
      'true',
    );
  });
});
