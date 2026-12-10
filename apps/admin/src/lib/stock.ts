import { api } from './api';
import type { ImageUrls } from './images';
import type { ProductStatus, StockStatus } from './products';

export interface StockItem {
  variantId: string;
  productId: string;
  productName: string;
  productStatus: ProductStatus;
  label: string;
  sku: string;
  ean: string | null;
  image: { alt: string; urls: ImageUrls } | null;
  stock: number;
  lowStockThreshold: number;
  stockStatus: StockStatus | null;
  /** ADMIN seulement. */
  costPrice?: string | null;
}

export const REASON_NAMES = {
  RESTOCK: 'Réception',
  ADJUSTMENT: 'Correction',
  RETURN: 'Retour client',
  SALE: 'Vente',
  IMPORT: 'Import',
} as const;

/** Motifs proposés à l'écran (le stock initial n'en est pas un). */
export const MOTIF_NAMES = {
  INVENTORY: 'Inventaire',
  BREAKAGE: 'Casse',
  LOSS: 'Perte',
  ENTRY_ERROR: 'Erreur de saisie',
  OTHER: 'Autre',
} as const;

export type Motif = keyof typeof MOTIF_NAMES;

export interface Movement {
  id: string;
  createdAt: string;
  reason: keyof typeof REASON_NAMES;
  motif: Motif | 'INITIAL' | null;
  note: string | null;
  reference: string | null;
  delta: number;
  stockBefore: number;
  stockAfter: number;
  actor: { id: string; name: string } | null;
  productId: string;
  productName: string;
  variantId: string;
  variantLabel: string;
  sku: string;
  costPrice?: string | null;
}

export interface Notification {
  id: string;
  type: 'LOW_STOCK' | 'OUT_OF_STOCK' | 'NEW_ORDER';
  message: string;
  read: boolean;
  createdAt: string;
  // LOW_STOCK/OUT_OF_STOCK seulement.
  productId: string | null;
  variantId: string | null;
  // NEW_ORDER seulement.
  orderId: string | null;
  orderNumber: string | null;
}

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export interface OperationResult {
  articles: number;
  lines: { variantId: string; stockBefore: number; stockAfter: number }[];
}

export interface ReceptionInput {
  reference?: string;
  note?: string;
  lines: {
    variantId: string;
    quantity: number;
    costPrice?: string;
    updateCostPrice?: boolean;
  }[];
}

export interface AdjustmentInput {
  variantId: string;
  motif: Motif;
  note?: string;
  /** La quantité réellement présente : l'API calcule l'écart. */
  counted: number;
}

const ROOT = '/api/admin/stock';
const send = (path: string, key: string, body: unknown) =>
  api<OperationResult>(`${ROOT}/${path}`, {
    method: 'POST',
    body,
    headers: { 'Idempotency-Key': key },
  });

export const stockApi = {
  variants: (query: URLSearchParams) =>
    api<Page<StockItem>>(`${ROOT}/variants?${query}`),
  variant: (id: string) =>
    api<StockItem>(`${ROOT}/variants/${encodeURIComponent(id)}`),
  lookup: (code: string) =>
    api<StockItem>(`${ROOT}/lookup?code=${encodeURIComponent(code)}`),
  movements: (query: URLSearchParams) =>
    api<Page<Movement>>(`${ROOT}/movements?${query}`),
  value: () =>
    api<{
      purchaseMillimes: string;
      saleMillimes: string;
      variantsWithoutCost: number;
    }>(`${ROOT}/value`),
  receive: (key: string, input: ReceptionInput) =>
    send('receptions', key, input),
  adjust: (key: string, input: AdjustmentInput) =>
    send('adjustments', key, input),
};

const NOTIFICATIONS = '/api/admin/notifications';

export const notificationsApi = {
  list: (page: number, pageSize?: number) =>
    api<Page<Notification>>(
      `${NOTIFICATIONS}?page=${page}${pageSize ? `&pageSize=${pageSize}` : ''}`,
    ),
  unreadCount: () => api<{ count: number }>(`${NOTIFICATIONS}/unread-count`),
  read: (id: string) =>
    api(`${NOTIFICATIONS}/${encodeURIComponent(id)}/read`, { method: 'PATCH' }),
  readAll: () => api(`${NOTIFICATIONS}/read-all`, { method: 'PATCH' }),
};

/** « Canne · 4,20 m » */
export const variantName = (item: { productName: string; label: string }) =>
  [item.productName, item.label].filter(Boolean).join(' · ');

export const formatDate = (iso: string) =>
  new Date(iso).toLocaleString('fr-FR', {
    timeZone: 'Africa/Tunis',
    dateStyle: 'short',
    timeStyle: 'short',
  });

/** « +5 », « −2 » (signe typographique). */
export const signed = (delta: number) =>
  delta > 0 ? `+${delta}` : `−${Math.abs(delta)}`;
