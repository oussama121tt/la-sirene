import { abbreviateAmount } from './abbreviate';

describe('abbreviateAmount', () => {
  it('affiche les petits montants en dinars entiers', () => {
    expect(abbreviateAmount('950.000')).toBe('950 DT');
    expect(abbreviateAmount('0.500')).toBe('1 DT');
    expect(abbreviateAmount('999.400')).toBe('999 DT');
  });

  it('abrège les milliers avec une décimale utile', () => {
    expect(abbreviateAmount('1000.000')).toBe('1 k DT');
    expect(abbreviateAmount('12500.000')).toBe('12,5 k DT');
    expect(abbreviateAmount('2500.000')).toBe('2,5 k DT');
    expect(abbreviateAmount('999999.000')).toBe('1 M DT');
  });

  it('abrège les millions', () => {
    expect(abbreviateAmount('1000000.000')).toBe('1 M DT');
    expect(abbreviateAmount('1200000.000')).toBe('1,2 M DT');
    expect(abbreviateAmount('15000000.000')).toBe('15 M DT');
  });

  it('laisse passer une valeur non reconnue', () => {
    expect(abbreviateAmount('abc')).toBe('abc');
  });
});
