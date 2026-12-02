import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { PaymentPill } from './PaymentPill';

afterEach(cleanup);

describe('PaymentPill', () => {
  it('distingue une commande payée d’une commande à encaisser', () => {
    const { rerender } = render(<PaymentPill status="UNPAID" />);
    expect(screen.getByText('Non payée')).toHaveClass('bg-stock-incoming');

    rerender(<PaymentPill status="PAID" />);
    expect(screen.getByText('Payée')).toHaveClass('bg-stock-available');
  });
});
