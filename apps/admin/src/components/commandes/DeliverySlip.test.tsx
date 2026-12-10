import { cleanup, render, screen } from '@testing-library/react';
import { DeliverySlip } from './DeliverySlip';
import type { AdminOrderDetail } from './types';

afterEach(cleanup);

const ORDER: AdminOrderDetail = {
  id: 'o1',
  number: 'LS-2026-0001',
  createdAt: '2026-12-02T09:00:00Z',
  customerName: 'Amira Ben Salah',
  phone: '22345678',
  governorate: 'Tunis',
  itemCount: 2,
  total: '12500.000',
  status: 'PENDING',
  paymentStatus: 'UNPAID',
  hasAccount: false,
  lines: [
    {
      name: 'Canne Horizon',
      variantLabel: 'Taille 4,20 m',
      sku: 'canne-horizon',
      quantity: 1,
      unitPrice: '12500.000',
      lineTotal: '12500.000',
    },
  ],
  address: '12 rue des Pêcheurs',
  city: 'La Marsa',
  subtotal: '12500.000',
  deliveryFee: '800.000',
  events: [],
  internalNotes: [],
};

describe('DeliverySlip', () => {
  it('contient le numéro, le client, les articles et le total', () => {
    render(<DeliverySlip order={ORDER} />);

    expect(screen.getByTestId('delivery-slip')).toBeInTheDocument();
    expect(screen.getByText('Bon de livraison')).toBeInTheDocument();
    expect(screen.getByText(/Commande n° LS-2026-0001/)).toBeInTheDocument();
    expect(screen.getByText('Amira Ben Salah')).toBeInTheDocument();
    expect(screen.getByText('+216 22 345 678')).toBeInTheDocument();
    expect(screen.getByText('Tunis · 12 rue des Pêcheurs, La Marsa')).toBeInTheDocument();
    expect(screen.getByText('Canne Horizon (Taille 4,20 m) × 1')).toBeInTheDocument();
    expect(screen.getAllByText('12 500,000 DT').length).toBeGreaterThan(0);
  });

  it('affiche les frais et la remise dans les totaux', () => {
    render(
      <DeliverySlip
        order={{
          ...ORDER,
          subtotal: '12500.000',
          discount: '2500.000',
          deliveryFee: '800.000',
          total: '11300.000',
        }}
      />,
    );

    expect(screen.getAllByText('11 300,000 DT').length).toBeGreaterThan(0);
    expect(screen.getAllByText(/2 500,000 DT/).length).toBeGreaterThan(0);
  });

  it('affiche la date du dernier événement, pas le premier', () => {
    render(
      <DeliverySlip
        order={{
          ...ORDER,
          events: [
            { status: 'PENDING', at: '2026-12-02T09:00:00Z', authorName: 'Système' },
            { status: 'CONFIRMED', at: '2026-12-03T10:00:00Z', authorName: 'Amine' },
          ],
        }}
      />,
    );

    expect(screen.getByText(/Mise à jour :/).textContent).toContain(
      '3 décembre 2026',
    );
  });
});
