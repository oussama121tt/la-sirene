import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { TopProductsTable } from './TopProductsTable';
import type { RankedItem } from './types';

afterEach(cleanup);

const ITEMS: RankedItem[] = [
  {
    label: 'Canne Horizon',
    sublabel: '4,20 m',
    value: '1200.000',
    quantity: 3,
  },
  {
    label: 'Moulinet 6000',
    sublabel: null,
    value: '249.900',
    quantity: 1,
  },
];

describe('TopProductsTable', () => {
  it('affiche les deux versions, mobile et tableau', () => {
    render(<TopProductsTable items={ITEMS} />);

    expect(screen.getByRole('table')).toBeInTheDocument();
    expect(screen.getAllByText('Canne Horizon')).toHaveLength(2);
    expect(screen.getAllByText('4,20 m')).toHaveLength(2);
    expect(screen.getAllByText(/200,000 DT/)).toHaveLength(2);
  });

  it('accorde la quantité au singulier sur mobile', () => {
    render(<TopProductsTable items={ITEMS} />);
    expect(screen.getByText('1 vendu')).toBeInTheDocument();
    expect(screen.getByText('3 vendus')).toBeInTheDocument();
  });

  it('affiche un état vide', () => {
    render(<TopProductsTable items={[]} />);
    expect(
      screen.getByText('Aucune vente sur cette période'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('table')).toBeNull();
  });
});
