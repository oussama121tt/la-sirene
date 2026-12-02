import type { DeliveryAddress } from '../../components/commande/types';
import { validateDelivery } from './validate-delivery';

const VALID: DeliveryAddress = {
  fullName: 'Amira Ben Salah',
  phone: '22 345 678',
  governorate: 'Tunis',
  city: 'La Marsa',
  address: '12 rue des Pêcheurs, près de la pharmacie',
  note: 'Appeler avant de livrer.',
};

describe('validateDelivery', () => {
  it('accepte une adresse complète valide', () => {
    expect(validateDelivery(VALID)).toEqual({});
  });

  it('accepte une note absente', () => {
    expect(validateDelivery({ ...VALID, note: undefined })).toEqual({});
  });

  it('exige un nom de 3 à 80 caractères', () => {
    expect(validateDelivery({ ...VALID, fullName: '  Jo ' })).toEqual({
      fullName: 'Indiquez votre nom et prénom.',
    });
    expect(
      validateDelivery({ ...VALID, fullName: 'a'.repeat(81) }).fullName,
    ).toBe('Indiquez votre nom et prénom.');
    expect(validateDelivery({ ...VALID, fullName: '  Ali  ' })).toEqual({});
  });

  it('exige un numéro tunisien valide', () => {
    expect(validateDelivery({ ...VALID, phone: '12345678' })).toEqual({
      phone: 'Numéro invalide : 8 chiffres, par exemple 22 345 678.',
    });
    expect(validateDelivery({ ...VALID, phone: '+216 22 345 678' })).toEqual(
      {},
    );
  });

  it('exige un gouvernorat de la liste', () => {
    expect(validateDelivery({ ...VALID, governorate: '' })).toEqual({
      governorate: 'Choisissez votre gouvernorat.',
    });
    expect(validateDelivery({ ...VALID, governorate: 'Paris' })).toEqual({
      governorate: 'Choisissez votre gouvernorat.',
    });
  });

  it('exige une ville de 2 à 60 caractères', () => {
    expect(validateDelivery({ ...VALID, city: ' A ' })).toEqual({
      city: 'Indiquez votre ville ou délégation.',
    });
    expect(validateDelivery({ ...VALID, city: 'a'.repeat(61) }).city).toBe(
      'Indiquez votre ville ou délégation.',
    );
  });

  it('exige une adresse de 5 à 200 caractères', () => {
    expect(validateDelivery({ ...VALID, address: 'Rue' })).toEqual({
      address: 'Indiquez votre adresse (rue, numéro, repère).',
    });
    expect(
      validateDelivery({ ...VALID, address: 'a'.repeat(201) }).address,
    ).toBe('Indiquez votre adresse (rue, numéro, repère).');
  });

  it('limite la note à 300 caractères', () => {
    expect(validateDelivery({ ...VALID, note: 'a'.repeat(301) })).toEqual({
      note: '300 caractères au maximum.',
    });
    expect(validateDelivery({ ...VALID, note: 'a'.repeat(300) })).toEqual({});
  });

  it('signale plusieurs erreurs à la fois', () => {
    const errors = validateDelivery({
      fullName: '',
      phone: '',
      governorate: '',
      city: '',
      address: '',
    });
    expect(Object.keys(errors)).toEqual([
      'fullName',
      'phone',
      'governorate',
      'city',
      'address',
    ]);
  });
});
