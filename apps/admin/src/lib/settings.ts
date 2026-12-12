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
  heroTitle: string | null;
  heroSlogan: string | null;
  heroText: string | null;
  heroCtaLabel: string | null;
  heroCtaHref: string | null;
  socialFacebook: string | null;
  socialInstagram: string | null;
  socialTiktok: string | null;
  legalName: string | null;
  taxId: string | null;
  tradeRegister: string | null;
  legalEmail: string | null;
  publisherName: string | null;
  hostName: string | null;
  hostAddress: string | null;
  hostPhone: string | null;
  returnDelay: string | null;
  jurisdiction: string | null;
  retentionOrders: string | null;
  retentionAccounts: string | null;
  retentionReviews: string | null;
  cgvText: string | null;
  mentionsText: string | null;
  privacyText: string | null;
  cookiesText: string | null;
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
