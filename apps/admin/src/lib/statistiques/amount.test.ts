import { amountToDinarText, parseAmount } from './amount';

describe('parseAmount', () => {
  it('lit les dinars en millimes, point ou virgule', () => {
    expect(parseAmount('12500.500')).toBe(12_500_500n);
    expect(parseAmount('189,9')).toBe(189_900n);
    expect(parseAmount('1 250 000')).toBe(1_250_000_000n);
  });

  it('refuse une valeur illisible', () => {
    for (const text of ['', 'abc', '1,0001', '-5']) {
      expect(parseAmount(text), text).toBeNull();
    }
  });
});

describe('amountToDinarText', () => {
  it('reconstruit un montant sur trois décimales', () => {
    expect(amountToDinarText(12_500_500n)).toBe('12500.500');
    expect(amountToDinarText(500n)).toBe('0.500');
    expect(amountToDinarText(-1_250n)).toBe('-1.250');
  });
});
