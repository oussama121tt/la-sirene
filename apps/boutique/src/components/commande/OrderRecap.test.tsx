import { cleanup, render, screen } from '@testing-library/react';
import type { CartLine, CartTotals, DeliveryAddress } from './types';
import { OrderRecap } from './OrderRecap';

afterEach(cleanup);

const LINES: CartLine[] = [
  {
    id: 'ligne-1',
    productHref: '/produits/canne',
    name: 'Canne Horizon 4,20 m',
    variantLabel: 'Longueur 4,20 m',
    sku: 'CAN-HOR-420',
    image: null,
    unitPrice: '19.900',
    quantity: 2,
    maxQuantity: 5,
    stockStatus: 'IN_STOCK',
  },
  {
    id: 'ligne-2',
    productHref: '/produits/moulinet',
    name: 'Moulinet mer 6000',
    sku: 'MOU-MER-600',
    image: null,
    unitPrice: '189.900',
    quantity: 1,
    maxQuantity: 3,
    stockStatus: 'IN_STOCK',
  },
];

const ADDRESS: DeliveryAddress = {
  fullName: 'Amira Ben Salah',
  phone: '22345678',
  governorate: 'Tunis',
  city: 'La Marsa',
  address: '12 rue des Pêcheurs',
  note: 'Sonner deux fois.',
};

const TOTALS: CartTotals = {
  subtotal: '229.700',
  deliveryFee: '7.000',
  total: '236.700',
};

describe('OrderRecap', () => {
  it('affiche les lignes en format compact', () => {
    render(<OrderRecap lines={LINES} address={ADDRESS} totals={TOTALS} />);

    expect(screen.getByText('Canne Horizon 4,20 m')).toBeInTheDocument();
    expect(screen.getByText('2 × 19,900 DT')).toBeInTheDocument();
    expect(screen.getByText('39,800 DT')).toBeInTheDocument();
    expect(screen.getByText('1 × 189,900 DT')).toBeInTheDocument();
    expect(screen.getByText('189,900 DT')).toBeInTheDocument();
  });

  it('affiche l’adresse complète et le téléphone formaté', () => {
    render(<OrderRecap lines={LINES} address={ADDRESS} totals={TOTALS} />);

    expect(screen.getByText('Amira Ben Salah')).toBeInTheDocument();
    expect(screen.getByText('+216 22 345 678')).toBeInTheDocument();
    expect(screen.getByText('12 rue des Pêcheurs')).toBeInTheDocument();
    expect(screen.getByText('La Marsa, Tunis')).toBeInTheDocument();
    expect(screen.getByText('Note : Sonner deux fois.')).toBeInTheDocument();
  });

  it('ajoute le lien de modification de l’adresse', () => {
    render(
      <OrderRecap
        lines={LINES}
        address={ADDRESS}
        totals={TOTALS}
        editHref="/commande/livraison"
      />,
    );
    expect(screen.getByRole('link', { name: 'Modifier' })).toHaveAttribute(
      'href',
      '/commande/livraison',
    );
  });

  it('reprend le récapitulatif des montants', () => {
    render(<OrderRecap lines={LINES} address={ADDRESS} totals={TOTALS} />);
    expect(
      screen.getByLabelText('Récapitulatif du panier'),
    ).toBeInTheDocument();
    expect(screen.getByText('236,700 DT')).toBeInTheDocument();
  });
});
