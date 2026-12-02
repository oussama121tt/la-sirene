import { formatOrderDate } from './dates';

describe('formatOrderDate', () => {
  it('écrit la date en heure de Tunis', () => {
    expect(formatOrderDate('2026-12-02T09:00:00Z')).toBe('2 décembre 2026');
    expect(formatOrderDate('2026-12-01T23:30:00Z')).toBe('2 décembre 2026');
  });

  it('ajoute l’heure à la demande', () => {
    expect(formatOrderDate('2026-12-02T09:00:00Z', true)).toBe(
      '2 décembre 2026 à 10:00',
    );
  });

  it('laisse passer une date invalide', () => {
    expect(formatOrderDate('pas une date')).toBe('pas une date');
  });
});
