import { SLUG_PATTERN, slugify } from './slugify.js';

describe('slugify', () => {
  it.each([
    ["Pêche à l'anglaise", 'peche-a-l-anglaise'],
    ['Pêche à l’anglaise', 'peche-a-l-anglaise'],
    ['Pêche au flotteur (bolognaise)', 'peche-au-flotteur-bolognaise'],
    ['Hameçons et montages', 'hamecons-et-montages'],
    ['  Palmes, masques & tubas ', 'palmes-masques-tubas'],
    ['Œillets', 'oeillets'],
  ])('« %s » → « %s »', (name, slug) => {
    expect(slugify(name)).toBe(slug);
    expect(slug).toMatch(SLUG_PATTERN);
  });

  it('ne dépasse pas 80 caractères et ne finit pas par un tiret', () => {
    const slug = slugify(`${'a'.repeat(79)} b`);
    expect(slug).toBe('a'.repeat(79));
  });
});
