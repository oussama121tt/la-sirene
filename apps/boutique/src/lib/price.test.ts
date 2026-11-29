import {
  discountLabel,
  discountPercent,
  formatPrice,
  toMillimes,
} from './price';

describe('toMillimes', () => {
  it('convertit sans passer par un nombre à virgule flottante', () => {
    expect(toMillimes('189.900')).toBe(189900n);
    expect(toMillimes('0.100') + toMillimes('0.200')).toBe(300n);
    expect(toMillimes('13204.800')).toBe(13204800n);
  });

  it('refuse un format invalide', () => {
    expect(() => toMillimes('189,900')).toThrow();
    expect(() => toMillimes('abc')).toThrow();
    expect(() => toMillimes('12.34')).toThrow();
    expect(() => toMillimes('')).toThrow();
    expect(() => toMillimes('1234567890.000')).toThrow();
  });
});

describe('formatPrice', () => {
  it('formate un prix sans milliers', () => {
    expect(formatPrice('189.900')).toBe('189,900\u00A0DT');
    expect(formatPrice('0.100')).toBe('0,100\u00A0DT');
  });

  it('sépare les milliers par une espace fine insécable', () => {
    expect(formatPrice('13204.800')).toBe('13\u202F204,800\u00A0DT');
    expect(formatPrice('1234567.000')).toBe('1\u202F234\u202F567,000\u00A0DT');
  });
});

describe('discountPercent', () => {
  it('arrondit à l’entier inférieur', () => {
    expect(discountPercent('189.900', '219.000')).toBe(13);
  });

  it('renvoie null sans remise', () => {
    expect(discountPercent('189.900', '189.900')).toBeNull();
    expect(discountPercent('189.900', '150.000')).toBeNull();
  });
});

describe('discountLabel', () => {
  it('affiche la remise avec le signe moins typographique', () => {
    expect(discountLabel('189.900', '219.000')).toBe('\u221213\u00A0%');
  });

  it('masque une remise inférieure à 1 %', () => {
    expect(discountLabel('189.900', '190.000')).toBeNull();
    expect(discountLabel('189.900', null)).toBeNull();
  });
});
