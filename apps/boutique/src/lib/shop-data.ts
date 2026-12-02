// Les réglages lus côté serveur (en cache, rafraîchis à chaque modification).
import { getSettings } from './api';
import type { SettingsData } from './api/types';

const EMPTY: SettingsData = {
  name: 'La Sirène',
  phone: null,
  address: null,
  hours: null,
  deliveryTimes: null,
  returnsPolicy: null,
  about: null,
  shipping: { defaultFee: null, freeAbove: null, perGovernorate: {} },
};

/** Une API qui ne répond pas ne doit pas faire tomber toute la boutique. */
export async function getShop(): Promise<SettingsData> {
  try {
    return await getSettings();
  } catch {
    return EMPTY;
  }
}
