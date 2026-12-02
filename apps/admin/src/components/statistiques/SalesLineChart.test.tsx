import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { SalesLineChart } from './SalesLineChart';
import type { SeriesPoint } from './types';

afterEach(cleanup);

const POINTS: SeriesPoint[] = [
  { date: '2026-12-01', value: '100.000' },
  { date: '2026-12-02', value: '125.500' },
];

const PREVIOUS: SeriesPoint[] = [
  { date: '2026-11-29', value: '90.000' },
  { date: '2026-11-30', value: '100.000' },
];

describe('SalesLineChart', () => {
  it('résume la période dans son libellé accessible', () => {
    render(
      <SalesLineChart
        points={POINTS}
        previous={PREVIOUS}
        label="Ventes des 30 derniers jours"
      />,
    );

    expect(
      screen.getByRole('img', {
        name: 'Ventes des 30 derniers jours : 225,500 DT, en hausse de 18,7 %',
      }),
    ).toBeInTheDocument();
  });

  it('trace la période précédente en pointillés', () => {
    const { container } = render(
      <SalesLineChart points={POINTS} previous={PREVIOUS} />,
    );
    expect(
      container.querySelector('path[stroke-dasharray]'),
    ).not.toBeNull();
    expect(screen.getByText('Période précédente')).toBeInTheDocument();
  });

  it('affiche un état vide', () => {
    render(<SalesLineChart points={[]} />);
    expect(
      screen.getByText('Aucune vente sur cette période'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('img')).toBeNull();
  });

  it('affiche le détail au survol d’un point', () => {
    const { container } = render(<SalesLineChart points={POINTS} />);
    const point = container.querySelector('[data-point="1"]');
    expect(point).not.toBeNull();

    fireEvent.mouseEnter(point as Element);
    expect(screen.getByText(/125,500 DT/)).toBeInTheDocument();

    fireEvent.mouseLeave(point as Element);
    expect(
      screen.getByText('Survolez ou touchez un point pour voir le détail.'),
    ).toBeInTheDocument();
  });

  it('navigue au clavier entre les points', () => {
    const { container } = render(<SalesLineChart points={POINTS} />);
    const first = container.querySelector('[data-point="0"]') as SVGCircleElement;
    const second = container.querySelector('[data-point="1"]') as SVGCircleElement;

    fireEvent.focus(first);
    expect(screen.getByText(/100,000 DT/)).toBeInTheDocument();

    fireEvent.keyDown(first, { key: 'ArrowRight' });
    expect(screen.getByText(/125,500 DT/)).toBeInTheDocument();

    fireEvent.keyDown(second, { key: 'ArrowLeft' });
    expect(screen.getByText(/100,000 DT/)).toBeInTheDocument();
  });

  it('affiche le tableau équivalent à la demande', () => {
    render(<SalesLineChart points={POINTS} previous={PREVIOUS} />);

    const toggle = screen.getByRole('button', { name: 'Voir les données' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('table')).toBeNull();

    fireEvent.click(toggle);

    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('table')).toBeInTheDocument();
    // 100,000 apparaît dans la période courante et dans la précédente.
    expect(screen.getAllByText('100,000 DT')).toHaveLength(2);
    expect(screen.getByText('125,500 DT')).toBeInTheDocument();
    expect(screen.getByText('90,000 DT')).toBeInTheDocument();
  });
});
