import { api } from './api';

/** Ce que l'API renvoie (montants en chaînes à 3 décimales). */
export interface Settings {
  name: string;
  phone: string | null;
  address: string | null;
  hours: string | null;
  deliveryTimes: string | null;
  returnsPolicy: string | null;
  about: string | null;
  defaultFee: string | null;
  freeAbove: string | null;
  feePerGovernorate: Record<string, string>;
  emailOrderReceived: boolean;
  emailOrderShipped: boolean;
  emailOrderCancelled: boolean;
  adminAlertEmail: string | null;
  maxOrderAmount: string | null;
  updatedAt: string;
}

export type SettingsInput = Omit<Settings, 'feePerGovernorate'> & {
  feePerGovernorate: Record<string, string> | null;
};

const URL_ = '/api/admin/settings';

export const settingsApi = {
  get: () => api<Settings>(URL_),
  save: (body: SettingsInput) => api<Settings>(URL_, { method: 'PUT', body }),
};
