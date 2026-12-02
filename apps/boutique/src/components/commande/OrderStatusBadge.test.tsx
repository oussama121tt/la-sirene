import { cleanup, render, screen } from '@testing-library/react';
import type { OrderStatus } from './types';
import { OrderStatusBadge } from './OrderStatusBadge';

afterEach(cleanup);

const LABELS: Record<OrderStatus, string> = {
  PENDING: 'En attente de confirmation',
  CONFIRMED: 'Confirmée',
  PREPARING: 'En préparation',
  SHIPPED: 'Expédiée',
  DELIVERED: 'Livrée',
  CANCELLED: 'Annulée',
  RETURNED: 'Retournée',
};

describe('OrderStatusBadge', () => {
  it.each(Object.entries(LABELS))(
    'affiche le libellé de %s',
    (status, label) => {
      render(<OrderStatusBadge status={status as OrderStatus} />);
      expect(screen.getByText(label)).toBeInTheDocument();
    },
  );

  it('garde du texte blanc contrasté', () => {
    render(<OrderStatusBadge status="DELIVERED" />);
    expect(screen.getByText('Livrée')).toHaveClass('bg-stock-available');
    expect(screen.getByText('Livrée')).toHaveClass('text-white');
  });
});
