/**
 * Graduations rondes partant de zéro : 1, 2, 2,5, 5 ou 10 fois une puissance
 * de dix. Renvoie des millimes.
 */
export function niceTicks(maxMillimes: bigint, count = 4): bigint[] {
  if (maxMillimes <= 0n) {
    return [0n];
  }

  const intervals = BigInt(Math.max(1, Math.floor(count)));
  const raw = (maxMillimes + intervals - 1n) / intervals;

  let magnitude = 1n;
  while (magnitude * 10n <= raw) {
    magnitude *= 10n;
  }

  const candidates = new Set<bigint>([
    magnitude,
    magnitude * 2n,
    magnitude * 5n,
    magnitude * 10n,
  ]);
  // 2,5 × 10^n n'est entier qu'à partir de 10.
  if (magnitude % 2n === 0n) {
    candidates.add((magnitude * 25n) / 10n);
  }

  const step =
    [...candidates]
      .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))
      .find((candidate) => candidate >= raw) ?? magnitude * 10n;

  const top = ((maxMillimes + step - 1n) / step) * step;
  const ticks: bigint[] = [];
  for (let value = 0n; value <= top; value += step) {
    ticks.push(value);
  }
  return ticks;
}
