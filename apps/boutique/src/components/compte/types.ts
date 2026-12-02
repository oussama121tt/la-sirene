import type { ProductCardData } from '../catalogue/types';
import type { DeliveryAddress } from '../commande/types';

export interface CustomerProfile {
  fullName: string | null;
  /** 8 chiffres, sans indicatif. */
  phone: string;
  email: string | null;
}

export interface SavedAddress extends DeliveryAddress {
  id: string;
  label: string | null;
  isDefault: boolean;
}

export interface WishlistItem extends ProductCardData {
  id: string;
  addedAt: string;
}
