import { cleanup, render, screen } from '@testing-library/react';
import { OrderConfirmation } from './OrderConfirmation';

afterEach(cleanup);

describe('OrderConfirmation', () => {
  it('affiche le numéro, le téléphone et les deux actions', () => {
    render(
      <OrderConfirmation
        orderNumber="CMD-2026-0042"
        phone="22345678"
        trackHref="/commande/CMD-2026-0042"
      />,
    );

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
      screen.getByText('Vous recevrez aussi un SMS de confirmation.'),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Suivre ma commande' }),
    ).toHaveAttribute('href', '/commande/CMD-2026-0042');
    expect(
      screen.getByRole('link', { name: 'Continuer mes achats' }),
    ).toHaveAttribute('href', '/');
  });

  it('affiche une coche décorative animée', () => {
    const { container } = render(
      <OrderConfirmation orderNumber="42" phone="22345678" trackHref="/suivi" />,
    );
    const circle = container.querySelector('.commande-check-pop');
    expect(circle).not.toBeNull();
    expect(circle?.querySelector('svg')).toHaveAttribute(
      'aria-hidden',
      'true',
    );
  });
});
