import { api } from '../api';
import type { Page } from '../stock';
import type {
  AdminOrderDetail,
  AdminOrderListItem,
  AdminOrderStatus,
} from '../../components/commandes/types';
import type { StatusChangePayload } from '../../components/commandes/StatusChangeDialog';
import type { OrdersFilterValue } from '../../components/commandes/OrdersFilters';

const ROOT = '/api/admin/orders';

export interface OrdersPage extends Page<AdminOrderListItem> {
  counts: Partial<Record<AdminOrderStatus, number>>;
}

function query(filters: OrdersFilterValue, page: number): string {
  const params = new URLSearchParams({ page: String(page) });
  if (filters.search) {
    params.set('search', filters.search);
  }
  if (filters.status !== 'ALL') {
    params.set('status', filters.status);
  }
  if (filters.period !== 'all') {
    params.set('period', filters.period);
  }
  if (filters.governorate) {
    params.set('governorate', filters.governorate);
  }
  return params.toString();
}

export const ordersApi = {
  list: (filters: OrdersFilterValue, page = 1) =>
    api<OrdersPage>(`${ROOT}?${query(filters, page)}`),
  detail: (id: string) =>
    api<AdminOrderDetail>(`${ROOT}/${encodeURIComponent(id)}`),
  changeStatus: (id: string, to: AdminOrderStatus, payload: StatusChangePayload) =>
    api<AdminOrderDetail>(`${ROOT}/${encodeURIComponent(id)}/status`, {
      method: 'PATCH',
      body: { to, ...payload },
    }),
  addNote: (id: string, text: string) =>
    api<AdminOrderDetail>(`${ROOT}/${encodeURIComponent(id)}/notes`, {
      method: 'POST',
      body: { text },
    }),
};
