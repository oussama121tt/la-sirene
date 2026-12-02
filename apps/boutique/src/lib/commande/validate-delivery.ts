import type { DeliveryAddress } from '../../components/commande/types';
import { GOVERNORATES } from '@la-sirene/format/governorates';
import { normalizeTunisianPhone } from '@la-sirene/format/phone';

export type DeliveryErrors = Partial<Record<keyof DeliveryAddress, string>>;

/** Règles de saisie de l'adresse. Un objet vide signifie que tout est valide. */
export function validateDelivery(values: DeliveryAddress): DeliveryErrors {
  const errors: DeliveryErrors = {};

  const fullName = values.fullName.trim();
  if (fullName.length < 3 || fullName.length > 80) {
    errors.fullName = 'Indiquez votre nom et prénom.';
  }

  if (normalizeTunisianPhone(values.phone) === null) {
    errors.phone = 'Numéro invalide : 8 chiffres, par exemple 22 345 678.';
  }

  if (!GOVERNORATES.includes(values.governorate)) {
    errors.governorate = 'Choisissez votre gouvernorat.';
  }

  const city = values.city.trim();
  if (city.length < 2 || city.length > 60) {
    errors.city = 'Indiquez votre ville ou délégation.';
  }

  const address = values.address.trim();
  if (address.length < 5 || address.length > 200) {
    errors.address = 'Indiquez votre adresse (rue, numéro, repère).';
  }

  if ((values.note ?? '').trim().length > 300) {
    errors.note = '300 caractères au maximum.';
  }

  return errors;
}
