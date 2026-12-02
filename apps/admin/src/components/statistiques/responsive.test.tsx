import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { BarChartHorizontal } from './BarChartHorizontal';
import { ChartCard } from './ChartCard';
import { GovernorateTable } from './GovernorateTable';
import { KpiGrid } from './KpiGrid';
import { LowStockWidget } from './LowStockWidget';
import { PeriodSelector } from './PeriodSelector';
import { SalesLineChart } from './SalesLineChart';
import { TopProductsTable } from './TopProductsTable';
import type { RankedItem, SeriesPoint } from './types';

afterEach(cleanup);

const WIDTHS = [320, 1280];

const POINTS: SeriesPoint[] = [
  { date: '2026-11-30', value: '1250.500' },
  { date: '2026-12-01', value: '1890.000' },
  { date: '2026-12-02', value: '980.750' },
];

const PREVIOUS: SeriesPoint[] = [
  { date: '2026-11-27', value: '1100.000' },
  { date: '2026-11-28', value: '1600.000' },
  { date: '2026-11-29', value: '900.000' },
];

const RANKED: RankedItem[] = [
  {
    label: 'Canne surfcasting Horizon 4,20 m',
    sublabel: 'Longueur 4,20 m',
    value: '12500.000',
    quantity: 42,
    href: '/produits/canne',
  },
  {
    label: 'Moulinet mer 6000',
    value: '8900.000',
    quantity: 18,
  },
];

function AtWidth({ width, children }: { width: number; children: ReactNode }) {
  return (
    <div data-testid={`width-${width}`} style={{ width }}>
      {children}
    </div>
  );
}

describe('statistiques à 320 px et 1280 px', () => {
  for (const width of WIDTHS) {
    it(`rend la courbe à ${width} px`, () => {
      render(
        <AtWidth width={width}>
          <SalesLineChart points={POINTS} previous={PREVIOUS} />
        </AtWidth>,
      );
      const svg = screen.getByRole('img');
      expect(svg).toHaveAttribute('viewBox', '0 0 600 240');
      expect(svg).toHaveClass('w-full');
    });

    it(`rend les barres horizontales à ${width} px`, () => {
      render(
        <AtWidth width={width}>
          <BarChartHorizontal items={RANKED} />
        </AtWidth>,
      );
      expect(screen.getAllByRole('listitem')).toHaveLength(2);
    });

    it(`rend le tableau des produits à ${width} px`, () => {
      render(
        <AtWidth width={width}>
          <TopProductsTable items={RANKED} />
        </AtWidth>,
      );
      expect(screen.getByRole('table')).toBeInTheDocument();
    });

    it(`rend les gouvernorats à ${width} px`, () => {
      render(
        <AtWidth width={width}>
          <GovernorateTable items={RANKED} />
        </AtWidth>,
      );
      expect(screen.getByRole('table')).toBeInTheDocument();
    });

    it(`rend le stock bas à ${width} px`, () => {
      render(
        <AtWidth width={width}>
          <LowStockWidget
            items={[
              {
                id: 'v1',
                name: 'Canne Horizon',
                variantLabel: '4,20 m',
                stock: 2,
                href: '/stock/v1',
              },
            ]}
          />
        </AtWidth>,
      );
      expect(screen.getByText('Canne Horizon')).toBeInTheDocument();
    });

    it(`rend les indicateurs à ${width} px`, () => {
      render(
        <AtWidth width={width}>
          <KpiGrid
            kpis={[
              { label: 'Ventes', value: '12500.000', kind: 'money' },
              { label: 'Commandes', value: '42', kind: 'count' },
            ]}
          />
        </AtWidth>,
      );
      expect(screen.getAllByRole('article')).toHaveLength(2);
    });

    it(`rend le sélecteur de période à ${width} px`, () => {
      render(
        <AtWidth width={width}>
          <PeriodSelector value="7d" onChange={() => undefined} />
        </AtWidth>,
      );
      expect(screen.getAllByRole('radio')).toHaveLength(5);
    });

    it(`rend le cadre commun à ${width} px`, () => {
      render(
        <AtWidth width={width}>
          <ChartCard title="Ventes" subtitle="7 derniers jours">
            <p>Contenu</p>
          </ChartCard>
        </AtWidth>,
      );
      expect(screen.getByText('Contenu')).toBeInTheDocument();
    });
  }
});
