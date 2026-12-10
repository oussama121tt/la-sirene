export type AdminOrderStatus =
  | 'PENDING'
  | 'CONFIRMED'
  | 'PREPARING'
  | 'SHIPPED'
  | 'DELIVERED'
  | 'CANCELLED'
  | 'RETURNED';

export type PaymentStatus = 'UNPAID' | 'PAID';

export interface AdminOrderListItem {
  id: string;
  number: string;
  /** Date ISO. */
  createdAt: string;
  customerName: string;
  /** 8 chiffres, sans indicatif. */
  phone: string;
  governorate: string;
  itemCount: number;
  total: string;
  status: AdminOrderStatus;
  paymentStatus: PaymentStatus;
}

export interface AdminOrderLine {
  name: string;
  variantLabel?: string | null;
  sku: string;
  quantity: number;
  unitPrice: string;
  lineTotal: string;
}

export interface AdminOrderEvent {
  status: AdminOrderStatus;
  /** Date ISO. */
  at: string;
  authorName: string;
  note?: string | null;
}

export interface AdminInternalNote {
  authorName: string;
  /** Date ISO. */
  at: string;
  text: string;
}

export interface AdminOrderDetail extends AdminOrderListItem {
  lines: AdminOrderLine[];
  address: string;
  city: string;
  email?: string | null;
  /** Un client inscrit a passé ou réclamé cette commande. */
  hasAccount: boolean;
  /** Note laissée par le client à la commande. */
  note?: string | null;
  subtotal: string;
  discount?: string | null;
  couponCode?: string | null;
  deliveryFee: string;
  total: string;
  events: AdminOrderEvent[];
  internalNotes: AdminInternalNote[];
}
