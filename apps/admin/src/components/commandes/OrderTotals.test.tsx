import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { OrderTotals } from './OrderTotals';

afterEach(cleanup);

describe('OrderTotals', () => {
  it('montre le sous-total, la remise, les frais et le total', () => {
    render(
      <OrderTotals
        subtotal="12500.000"
        discount="2500.000"
        deliveryFee="800.000"
        total="11300.000"
      />,
    );

    expect(screen.getByText('Sous-total')).toBeInTheDocument();
    expect(screen.getByText('− 2 500,000 DT')).toBeInTheDocument();
    expect(screen.getByText('Frais de livraison')).toBeInTheDocument();
    expect(screen.getByText('800,000 DT')).toBeInTheDocument();
    expect(screen.getByText('Total TTC')).toBeInTheDocument();
    expect(screen.getByText('11 300,000 DT')).toBeInTheDocument();
  });

  it('cache la remise quand elle est nulle', () => {
    render(
      <OrderTotals
        subtotal="12500.000"
        deliveryFee="800.000"
        total="13300.000"
      />,
    );

    expect(screen.queryByText('Remise')).toBeNull();
    expect(screen.getByText('13 300,000 DT')).toBeInTheDocument();
  });
});
