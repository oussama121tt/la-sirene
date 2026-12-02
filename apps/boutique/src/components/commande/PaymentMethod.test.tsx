import { cleanup, render, screen } from '@testing-library/react';
import { PaymentMethod } from './PaymentMethod';

afterEach(cleanup);

describe('PaymentMethod', () => {
  it('propose un seul choix, coché par défaut', () => {
    render(<PaymentMethod />);
    const radios = screen.getAllByRole('radio');
    expect(radios).toHaveLength(1);
    expect(radios[0]).toBeChecked();
    expect(screen.getByRole('radiogroup')).toBeInTheDocument();
  });

  it('explique le paiement en espèces', () => {
    render(<PaymentMethod />);
    expect(
      screen.getByText('Paiement à la livraison'),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        'Vous payez en espèces au livreur, à la réception de votre colis.',
      ),
    ).toBeInTheDocument();
  });
});
