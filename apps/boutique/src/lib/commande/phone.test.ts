import { formatTunisianPhone, normalizeTunisianPhone } from './phone';

describe('normalizeTunisianPhone', () => {
  it('accepte les séparateurs usuels', () => {
    expect(normalizeTunisianPhone('22 345 678')).toBe('22345678');
    expect(normalizeTunisianPhone('22.345.678')).toBe('22345678');
    expect(normalizeTunisianPhone('22-345-678')).toBe('22345678');
    expect(normalizeTunisianPhone('(22) 345 678')).toBe('22345678');
  });

  it('retire les indicatifs +216, 00216 et 216', () => {
    expect(normalizeTunisianPhone('+216 22345678')).toBe('22345678');
    expect(normalizeTunisianPhone('0021622345678')).toBe('22345678');
    expect(normalizeTunisianPhone('216-22-345-678')).toBe('22345678');
    expect(normalizeTunisianPhone('+21622345678')).toBe('22345678');
  });

  it('accepte les préfixes mobiles et fixes autorisés', () => {
    for (const prefix of ['2', '3', '4', '5', '7', '9']) {
      expect(normalizeTunisianPhone(`${prefix}2345678`)).toBe(
        `${prefix}2345678`,
      );
    }
  });

  it('refuse un préfixe inconnu', () => {
    expect(normalizeTunisianPhone('12345678')).toBeNull();
    expect(normalizeTunisianPhone('62345678')).toBeNull();
  });

  it('refuse un nombre de chiffres incorrect', () => {
    expect(normalizeTunisianPhone('2234567')).toBeNull();
    expect(normalizeTunisianPhone('223456789')).toBeNull();
  });

  it('refuse les lettres et le vide', () => {
    expect(normalizeTunisianPhone('22 345 67a')).toBeNull();
    expect(normalizeTunisianPhone('')).toBeNull();
  });
});

describe('formatTunisianPhone', () => {
  it('groupe le numéro par deux, trois et trois chiffres', () => {
    expect(formatTunisianPhone('22345678')).toBe('+216 22 345 678');
    expect(formatTunisianPhone('98123456')).toBe('+216 98 123 456');
  });
});
