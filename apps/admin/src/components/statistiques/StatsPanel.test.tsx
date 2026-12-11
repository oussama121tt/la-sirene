import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { StatsPanel } from './StatsPanel';

const report = vi.hoisted(() => vi.fn());
const lowStock = vi.hoisted(() => vi.fn());
const exportUrl = vi.hoisted(() => vi.fn(() => '/api/admin/stats/export.xlsx'));
vi.mock('../../lib/statistiques/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../lib/statistiques/api')>()),
  statsApi: { report, lowStock, exportUrl },
}));

const ordersList = vi.hoisted(() => vi.fn());
vi.mock('../../lib/commandes/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../lib/commandes/api')>()),
  ordersApi: { list: ordersList },
}));

const BASE_REPORT = {
  totals: {
    revenue: '149.700',
    orderCount: 2,
    cancelledCount: 1,
    returnedCount: 1,
    itemsSold: 3,
    couponUsedCount: 0,
  },
  previousTotals: null,
  series: [{ date: '2026-12-05', value: '149.700' }],
  previousSeries: [],
  topProducts: [],
  byGovernorate: [],
  byFamily: [],
  byBrand: [],
  coupons: [],
  cancellationRate: 33.3,
};

describe('StatsPanel', () => {
  afterEach(cleanup);

  it('EMPLOYE ne voit ni la marge ni la valeur du stock', async () => {
    report.mockResolvedValue(BASE_REPORT);
    lowStock.mockResolvedValue([]);
    ordersList.mockResolvedValue({ items: [], total: 0, page: 1, pageSize: 25, counts: {} });

    render(<StatsPanel role="EMPLOYE" />);

    await waitFor(() => expect(screen.getByText('Chiffre d’affaires')).toBeInTheDocument());
    expect(screen.queryByText('Marge')).toBeNull();
    expect(screen.queryByText('Valeur du stock')).toBeNull();
  });

  it('ADMIN voit la marge et la valeur du stock', async () => {
    report.mockResolvedValue({
      ...BASE_REPORT,
      margin: '60.000',
      marginExcludedItems: 0,
      stockValue: '5000.000',
    });
    lowStock.mockResolvedValue([]);
    ordersList.mockResolvedValue({ items: [], total: 0, page: 1, pageSize: 25, counts: {} });

    render(<StatsPanel role="ADMIN" />);

    await waitFor(() => expect(screen.getByText('Marge')).toBeInTheDocument());
    expect(screen.getByText('Valeur du stock')).toBeInTheDocument();
  });

  it('met en avant les commandes en attente', async () => {
    report.mockResolvedValue(BASE_REPORT);
    lowStock.mockResolvedValue([]);
    ordersList.mockResolvedValue({ items: [], total: 4, page: 1, pageSize: 25, counts: {} });

    render(<StatsPanel role="ADMIN" />);

    await waitFor(() =>
      expect(
        screen.getByText('4 commandes en attente de confirmation'),
      ).toBeInTheDocument(),
    );
  });
});
