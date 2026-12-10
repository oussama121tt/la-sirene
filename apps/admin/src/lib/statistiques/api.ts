import { api } from '../api';
import { stockApi, type StockItem } from '../stock';
import type { RankedItem, SeriesPoint } from '../../components/statistiques/types';
import type { LowStockItem } from '../../components/statistiques/LowStockWidget';

export interface StatsReport {
  totals: {
    revenue: string;
    orderCount: number;
    cancelledCount: number;
    returnedCount: number;
    itemsSold: number;
    couponUsedCount: number;
  };
  previousTotals: StatsReport['totals'] | null;
  series: SeriesPoint[];
  previousSeries: SeriesPoint[];
  topProducts: RankedItem[];
  byGovernorate: RankedItem[];
  byFamily: RankedItem[];
  byBrand: RankedItem[];
  coupons: RankedItem[];
  cancellationRate: number | null;
  margin?: string;
  marginExcludedItems?: number;
  stockValue?: string;
}

export interface StatsRange {
  from: string;
  to: string;
  previousFrom?: string;
  previousTo?: string;
}

function query(range: StatsRange): string {
  const params = new URLSearchParams({ from: range.from, to: range.to });
  if (range.previousFrom && range.previousTo) {
    params.set('previousFrom', range.previousFrom);
    params.set('previousTo', range.previousTo);
  }
  return params.toString();
}

function toLowStockItem(item: StockItem): LowStockItem {
  return {
    id: item.variantId,
    name: item.productName,
    variantLabel: item.label || null,
    stock: item.stock,
    href: `/produits/${item.productId}`,
  };
}

export const statsApi = {
  report: (range: StatsRange) =>
    api<StatsReport>(`/api/admin/stats?${query(range)}`),
  exportUrl: (range: StatsRange) => `/api/admin/stats/export.xlsx?${query(range)}`,
  async lowStock(): Promise<LowStockItem[]> {
    const params = new URLSearchParams({
      lowStock: 'true',
      sort: 'stock',
      order: 'asc',
      pageSize: '5',
    });
    const page = await stockApi.variants(params);
    return page.items.map(toLowStockItem);
  },
};
