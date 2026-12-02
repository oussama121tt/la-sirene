import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { BarChartHorizontal } from './BarChartHorizontal';
import type { RankedItem } from './types';

afterEach(cleanup);

const ITEMS: RankedItem[] = [
  { label: 'Canne Horizon', sublabel: '4,20 m', value: '500.000' },
  { label: 'Moulinet 6000', value: '250.000', href: '/produits/moulinet' },
];

describe('BarChartHorizontal', () => {
  it('affiche le libellé, le sous-libellé et le montant', () => {
    render(<BarChartHorizontal items={ITEMS} />);
    expect(screen.getByText('Canne Horizon')).toBeInTheDocument();
    expect(screen.getByText('4,20 m')).toBeInTheDocument();
    expect(screen.getByText('500,000 DT')).toBeInTheDocument();
    expect(screen.getByText('250,000 DT')).toBeInTheDocument();
  });

  it('proportionne les barres au maximum', () => {
    const { container } = render(<BarChartHorizontal items={ITEMS} />);
    const bars = container.querySelectorAll<HTMLElement>('div[style*="width"]');
    expect(bars[0].style.width).toBe('100%');
    expect(bars[1].style.width).toBe('50%');
  });

  it('ajoute un lien quand une adresse est fournie', () => {
    render(<BarChartHorizontal items={ITEMS} />);
    expect(
      screen.getByRole('link', { name: 'Moulinet 6000' }),
    ).toHaveAttribute('href', '/produits/moulinet');
    expect(screen.getAllByRole('link')).toHaveLength(1);
  });

  it('affiche un état vide', () => {
    render(<BarChartHorizontal items={[]} emptyLabel="Aucun produit vendu" />);
    expect(screen.getByText('Aucun produit vendu')).toBeInTheDocument();
  });

  it('limite le classement à dix lignes', () => {
    const many = Array.from({ length: 12 }, (_, index) => ({
      label: `Produit ${index + 1}`,
      value: `${index + 1}.000`,
    }));
    render(<BarChartHorizontal items={many} />);
    expect(screen.getAllByRole('listitem')).toHaveLength(10);
  });

  it('accepte des valeurs entières', () => {
    render(
      <BarChartHorizontal
        kind="count"
        items={[
          { label: 'Tunis', value: '42' },
          { label: 'Sfax', value: '21' },
        ]}
      />,
    );
    expect(screen.getByText('42')).toBeInTheDocument();
    expect(screen.getByText('21')).toBeInTheDocument();
  });
});
