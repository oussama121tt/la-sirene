import { formatRating } from './rating';

describe('formatRating', () => {
  it('affiche une virgule décimale', () => {
    expect(formatRating(4.5)).toBe('4,5');
    expect(formatRating(4.6)).toBe('4,6');
  });

  it('n’ajoute pas de décimale inutile', () => {
    expect(formatRating(4)).toBe('4');
    expect(formatRating(0)).toBe('0');
  });

  it('borne la note entre 0 et 5', () => {
    expect(formatRating(-1)).toBe('0');
    expect(formatRating(7)).toBe('5');
  });
});
