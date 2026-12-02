import { percentChange } from './delta';

describe('percentChange', () => {
  it('calcule une hausse arrondie à une décimale', () => {
    expect(percentChange(1082n, 1000n)).toEqual({
      percent: 8.2,
      direction: 'up',
    });
    expect(percentChange(12500n, 10000n)).toEqual({
      percent: 25,
      direction: 'up',
    });
  });

  it('calcule une baisse avec un signe négatif', () => {
    expect(percentChange(969n, 1000n)).toEqual({
      percent: -3.1,
      direction: 'down',
    });
  });

  it('signale une stabilité', () => {
    expect(percentChange(1000n, 1000n)).toEqual({
      percent: 0,
      direction: 'flat',
    });
  });

  it('renvoie null sans comparaison possible', () => {
    expect(percentChange(1000n, 0n)).toBeNull();
    expect(percentChange(1000n, null)).toBeNull();
    expect(percentChange(1000n, undefined)).toBeNull();
  });

  it('arrondit au plus proche', () => {
    expect(percentChange(1001n, 1000n)).toEqual({
      percent: 0.1,
      direction: 'up',
    });
    expect(percentChange(1004n, 1000n)).toEqual({
      percent: 0.4,
      direction: 'up',
    });
    expect(percentChange(1005n, 1000n)).toEqual({
      percent: 0.5,
      direction: 'up',
    });
  });
});
