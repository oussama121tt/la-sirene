import { lineTotal, subtractPrice, sumPrices } from './cart-math';

describe('lineTotal', () => {
  it('multiplie un prix par une quantité entière', () => {
    expect(lineTotal('19.900', 3)).toBe('59.700');
    expect(lineTotal('189.900', 1)).toBe('189.900');
    expect(lineTotal('189.900', 0)).toBe('0.000');
  });

  it('reste exact sur les grands montants', () => {
    expect(lineTotal('99999.999', 10)).toBe('999999.990');
  });

  it('refuse une quantité négative ou décimale', () => {
    expect(() => lineTotal('19.900', -1)).toThrow();
    expect(() => lineTotal('19.900', 1.5)).toThrow();
    expect(() => lineTotal('19.900', Number.NaN)).toThrow();
  });

  it('refuse un prix mal formé', () => {
    expect(() => lineTotal('19,900', 1)).toThrow();
  });
});

describe('sumPrices', () => {
  it('additionne sans erreur de virgule flottante', () => {
    expect(sumPrices(['0.100', '0.200'])).toBe('0.300');
    expect(sumPrices(['19.900', '59.700', '0.001'])).toBe('79.601');
  });

  it('renvoie « 0.000 » pour une liste vide', () => {
    expect(sumPrices([])).toBe('0.000');
  });
});

describe('subtractPrice', () => {
  it('soustrait deux prix', () => {
    expect(subtractPrice('59.700', '10.000')).toBe('49.700');
  });

  it('ne descend jamais sous zéro', () => {
    expect(subtractPrice('10.000', '10.000')).toBe('0.000');
    expect(subtractPrice('10.000', '15.000')).toBe('0.000');
  });
});
