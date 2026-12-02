import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { AdminOrderStatusPill } from './AdminOrderStatusPill';

afterEach(cleanup);

describe('AdminOrderStatusPill', () => {
  it('affiche le libellé de chaque état', () => {
    const { rerender } = render(<AdminOrderStatusPill status="PENDING" />);
    expect(screen.getByText('En attente de confirmation')).toBeInTheDocument();

    rerender(<AdminOrderStatusPill status="SHIPPED" />);
    expect(screen.getByText('Expédiée')).toBeInTheDocument();

    rerender(<AdminOrderStatusPill status="CANCELLED" />);
    expect(screen.getByText('Annulée')).toHaveClass('bg-stock-order');
  });
});
