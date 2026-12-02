// Contrats d'affichage du panier et de la commande. L'API sera adaptée à ces
// formes plus tard : la boutique ne calcule jamais de total elle-même.
import type { ProductImage, StockStatus } from '../catalogue/types';

export interface CartLine {
  id: string;
  productHref: string;
  name: string;
  brand?: string | null;
  variantLabel?: string | null;
  sku: string;
  image?: ProductImage | null;
  unitPrice: string;
  compareAtPrice?: string | null;
  quantity: number;
  /** Quantité maximale commandable. */
  maxQuantity: number;
  stockStatus: StockStatus;
}

export interface CartTotals {
  subtotal: string;
  /** Montant de la remise, positif. */
  discount?: string | null;
  couponCode?: string | null;
  /** null = pas encore calculée ; « 0.000 » = offerte. */
  deliveryFee?: string | null;
  total: string;
}

export interface DeliveryAddress {
  fullName: string;
  /** 8 chiffres, sans indicatif. */
  phone: string;
  governorate: string;
  city: string;
  address: string;
  note?: string;
}

export type OrderStatus =
  | 'PENDING'
  | 'CONFIRMED'
  | 'PREPARING'
  | 'SHIPPED'
  | 'DELIVERED'
  | 'CANCELLED'
  | 'RETURNED';

export interface OrderStatusEvent {
  status: OrderStatus;
  /** Date ISO. */
  at: string;
  note?: string | null;
}

export interface OrderSummary {
  href: string;
  number: string;
  createdAt: string;
  status: OrderStatus;
  itemCount: number;
  total: string;
}
