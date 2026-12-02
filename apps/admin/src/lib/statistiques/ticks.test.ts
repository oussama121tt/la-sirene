import { niceTicks } from './ticks';

describe('niceTicks', () => {
  it('propose des pas ronds partant de zéro', () => {
    expect(niceTicks(10_000_000n)).toEqual([
      0n,
      2_500_000n,
      5_000_000n,
      7_500_000n,
      10_000_000n,
    ]);
    expect(niceTicks(800n, 4)).toEqual([0n, 200n, 400n, 600n, 800n]);
  });

  it('arrondit le sommet au pas supérieur', () => {
    expect(niceTicks(1234n, 4)).toEqual([0n, 500n, 1000n, 1500n]);
    expect(niceTicks(950n, 4)).toEqual([0n, 250n, 500n, 750n, 1000n]);
  });

  it('reste borné pour de très petites valeurs', () => {
    expect(niceTicks(3n, 4)).toEqual([0n, 1n, 2n, 3n]);
  });

  it('gère l’absence de données', () => {
    expect(niceTicks(0n)).toEqual([0n]);
    expect(niceTicks(-5n)).toEqual([0n]);
  });

  it('respecte le nombre d’intervalles demandé', () => {
    expect(niceTicks(10_000n, 2)).toEqual([0n, 5000n, 10_000n]);
    expect(niceTicks(10_000n, 5)).toEqual([0n, 2000n, 4000n, 6000n, 8000n, 10_000n]);
  });
});
