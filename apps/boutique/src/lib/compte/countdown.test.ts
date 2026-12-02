import { formatCountdown } from './countdown';

describe('formatCountdown', () => {
  it('affiche minutes et secondes sur deux chiffres', () => {
    expect(formatCountdown(45)).toBe('0:45');
    expect(formatCountdown(65)).toBe('1:05');
    expect(formatCountdown(59)).toBe('0:59');
  });

  it('ne descend jamais sous zéro', () => {
    expect(formatCountdown(-3)).toBe('0:00');
    expect(formatCountdown(0)).toBe('0:00');
  });

  it('ignore les décimales', () => {
    expect(formatCountdown(4.9)).toBe('0:04');
  });
});
