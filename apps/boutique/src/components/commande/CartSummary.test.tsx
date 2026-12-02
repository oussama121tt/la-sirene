import { cleanup, render, screen } from '@testing-library/react';
import type { CartTotals } from './types';
import { CartSummary } from './CartSummary';

afterEach(cleanup);

const TOTALS: CartTotals = {
  subtotal: '79.800',
  deliveryFee: null,
  total: '79.800',
};

describe('CartSummary', () => {
  it('affiche le sous-total et une livraison non calculée', () => {
    render(<CartSummary totals={TOTALS} />);
    expect(screen.getByText('Sous-total')).toBeInTheDocument();
    // Sous-total et total sont identiques ici.
    expect(screen.getAllByText('79,800 DT')).toHaveLength(2);
    expect(
      screen.getByText('Calculée à l’étape suivante'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Paiement à la livraison, en espèces'),
    ).toBeInTheDocument();
  });

  it('affiche une livraison offerte', () => {
    render(
      <CartSummary
        totals={{ ...TOTALS, deliveryFee: '0.000', total: '79.800' }}
      />,
    );
    expect(screen.getByText('Offerte')).toBeInTheDocument();
  });

  it('affiche le montant de la livraison', () => {
    render(
      <CartSummary
        totals={{ ...TOTALS, deliveryFee: '7.000', total: '86.800' }}
      />,
    );
    expect(screen.getByText('7,000 DT')).toBeInTheDocument();
    expect(screen.getByText('86,800 DT')).toBeInTheDocument();
  });

  it('affiche la remise avec son code', () => {
    render(
      <CartSummary
        totals={{
          ...TOTALS,
          discount: '10.000',
          couponCode: 'PROMO10',
          total: '69.800',
        }}
      />,
    );
    expect(screen.getByText('Remise')).toBeInTheDocument();
    expect(screen.getByText('(PROMO10)')).toBeInTheDocument();
    expect(screen.getByText('− 10,000 DT')).toBeInTheDocument();
    expect(screen.getByText('69,800 DT')).toBeInTheDocument();
  });

  it('rend la zone d’action fournie', () => {
    render(
      <CartSummary totals={TOTALS}>
        <button type="button">Passer la commande</button>
      </CartSummary>,
    );
    expect(
      screen.getByRole('button', { name: 'Passer la commande' }),
    ).toBeInTheDocument();
  });
});
