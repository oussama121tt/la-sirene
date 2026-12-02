import { formatOrderPhone, normalizeOrderPhone } from './phone';

describe('normalizeOrderPhone', () => {
  it('accepte les séparateurs et l’indicatif', () => {
    expect(normalizeOrderPhone('22 345 678')).toBe('22345678');
    expect(normalizeOrderPhone('+216 22 345 678')).toBe('22345678');
    expect(normalizeOrderPhone('00216 22 345 678')).toBe('22345678');
  });

  it('refuse un numéro invalide', () => {
    expect(normalizeOrderPhone('123')).toBeNull();
    expect(normalizeOrderPhone('12000000')).toBeNull();
    expect(normalizeOrderPhone('abc')).toBeNull();
  });
});

describe('formatOrderPhone', () => {
  it('présente le numéro par groupes', () => {
    expect(formatOrderPhone('22345678')).toBe('+216 22 345 678');
    expect(formatOrderPhone('123')).toBe('123');
  });
});
