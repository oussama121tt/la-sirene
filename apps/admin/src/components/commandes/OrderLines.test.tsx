import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { OrderLines } from './OrderLines';
import type { AdminOrderLine } from './types';

afterEach(cleanup);

const LINES: AdminOrderLine[] = [
  {
    name: 'Canne Horizon',
    variantLabel: 'Taille 4,20 m',
    sku: 'canne-horizon',
    quantity: 1,
    unitPrice: '12500.000',
    lineTotal: '12500.000',
  },
  {
    name: 'Moulinet mer 6000',
    sku: 'moulinet-6000',
    quantity: 2,
    unitPrice: '2500.000',
    lineTotal: '5000.000',
  },
];

describe('OrderLines', () => {
  it('liste les articles avec leurs quantités et totaux', () => {
    render(<OrderLines lines={LINES} />);

    expect(
      screen.getByText('Canne Horizon (Taille 4,20 m) × 1'),
    ).toBeInTheDocument();
    expect(screen.getByText('Moulinet mer 6000 × 2')).toBeInTheDocument();
    expect(screen.getByText('12 500,000 DT')).toBeInTheDocument();
    expect(screen.getByText('5 000,000 DT')).toBeInTheDocument();
  });

  it('affiche un état vide', () => {
    render(<OrderLines lines={[]} />);
    expect(screen.getByText('Aucun article.')).toBeInTheDocument();
  });
});
