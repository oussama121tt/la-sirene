import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { KpiGrid } from './KpiGrid';
import type { Kpi } from './types';

afterEach(cleanup);

const KPIS: Kpi[] = [
  { label: 'Ventes', value: '108.000', kind: 'money' },
  { label: 'Commandes', value: '12', kind: 'count' },
  { label: 'Panier moyen', value: '9.000', kind: 'money' },
  { label: 'Conversion', value: '2.4', kind: 'percent' },
];

describe('KpiGrid', () => {
  it('rend une carte par indicateur', () => {
    render(<KpiGrid kpis={KPIS} />);
    expect(screen.getAllByRole('article')).toHaveLength(4);
    expect(screen.getByText('Ventes')).toBeInTheDocument();
    expect(screen.getByText('Conversion')).toBeInTheDocument();
  });

  it('propage le chargement à toutes les cartes', () => {
    render(<KpiGrid kpis={KPIS} loading />);
    expect(screen.getAllByText('Chargement…')).toHaveLength(4);
  });

  it('utilise deux colonnes puis quatre', () => {
    const { container } = render(<KpiGrid kpis={KPIS} />);
    expect(container.firstElementChild).toHaveClass(
      'grid-cols-2',
      'lg:grid-cols-4',
    );
  });
});
