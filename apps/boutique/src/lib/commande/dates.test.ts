import { formatDateFr } from './dates';

describe('formatDateFr', () => {
  it('affiche une date longue en français', () => {
    expect(formatDateFr('2026-12-02T09:00:00Z')).toBe('2 décembre 2026');
  });

  it('ajoute l’heure de Tunis quand elle est demandée', () => {
    expect(formatDateFr('2026-12-02T13:05:00Z', true)).toBe(
      '2 décembre 2026 à 14:05',
    );
  });

  it('bascule au lendemain à minuit heure de Tunis', () => {
    // 23 h 30 UTC = 0 h 30 le lendemain à Tunis (UTC+1).
    expect(formatDateFr('2026-12-01T23:30:00Z')).toBe('2 décembre 2026');
    expect(formatDateFr('2026-12-01T23:30:00Z', true)).toBe(
      '2 décembre 2026 à 00:30',
    );
  });

  it('rend la valeur telle quelle si la date est invalide', () => {
    expect(formatDateFr('pas-une-date')).toBe('pas-une-date');
  });
});
