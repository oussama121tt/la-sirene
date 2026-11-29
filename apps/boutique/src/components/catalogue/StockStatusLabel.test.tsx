import { cleanup, render, screen } from '@testing-library/react';
import { StockStatusLabel } from './StockStatusLabel';
import type { StockStatus } from './types';

afterEach(cleanup);

const LABELS: [StockStatus, string][] = [
  ['IN_STOCK', 'En stock'],
  ['LOW_STOCK', 'Stock limité'],
  ['OUT_OF_STOCK', 'Rupture de stock'],
  ['INCOMING', 'En arrivage'],
  ['ON_ORDER', 'Sur commande'],
];

describe('StockStatusLabel', () => {
  it.each(LABELS)('%s affiche « %s »', (status, label) => {
    render(<StockStatusLabel status={status} />);
    expect(screen.getByText(label)).toBeInTheDocument();
  });
});
