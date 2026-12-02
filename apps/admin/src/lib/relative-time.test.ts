import { describe, expect, it } from 'vitest';
import { relativeTime } from './relative-time';

const now = new Date('2026-12-02T12:00:00Z');
const ago = (ms: number) => new Date(now.getTime() - ms).toISOString();
const MIN = 60_000;

describe('date relative', () => {
  it.each([
    [10_000, 'à l’instant'],
    [5 * MIN, 'il y a 5 min'],
    [59 * MIN, 'il y a 59 min'],
    [2 * 60 * MIN, 'il y a 2 h'],
    [23 * 60 * MIN, 'il y a 23 h'],
    [3 * 24 * 60 * MIN, 'il y a 3 j'],
  ])('%i ms → %s', (elapsed, expected) => {
    expect(relativeTime(ago(elapsed), now).replace(/ | /g, ' ')).toBe(expected);
  });

  it('au-delà d’un mois, la date', () => {
    expect(relativeTime(ago(60 * 24 * 60 * MIN), now)).toMatch(
      /\d{2}\/\d{2}\/\d{2,4}/,
    );
  });
});
