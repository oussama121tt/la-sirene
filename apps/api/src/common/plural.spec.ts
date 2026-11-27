import { plural } from './plural.js';

describe('plural', () => {
  it.each([
    [0, '0 produit'],
    [1, '1 produit'],
    [2, '2 produits'],
  ])('%i', (count, expected) => {
    expect(plural(count, 'produit')).toBe(expected);
  });
});
