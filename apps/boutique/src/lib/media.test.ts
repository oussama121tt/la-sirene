import { describe, expect, it } from 'vitest';
import { sameOriginMedia, withSameOriginMedia } from './media';

const FILE = '/media/hero/34049f70-6c80-45b2-a319-88153493ed06-1600.webp';

describe('images servies par la boutique', () => {
  it.each([
    `http://localhost:3001${FILE}`,
    `https://api.la-sirene.tn${FILE}`,
  ])('%s devient un chemin du site', (url) => {
    expect(sameOriginMedia(url)).toBe(FILE);
  });

  it.each([
    'https://exemple.tn/media/hero/pas-un-uuid-400.webp',
    'https://exemple.tn/media/autre/34049f70-6c80-45b2-a319-88153493ed06-400.webp',
    'https://exemple.tn/produit/canne',
    'Canne spinning',
  ])('laisse « %s » tel quel', (value) => {
    expect(sameOriginMedia(value)).toBe(value);
  });

  it('parcourt toute la réponse, sans toucher au reste', () => {
    const data = {
      hero: [{ '400': `http://api${FILE}` }],
      name: 'Accueil',
      price: 12,
      image: null,
    };
    expect(withSameOriginMedia(data)).toEqual({
      hero: [{ '400': FILE }],
      name: 'Accueil',
      price: 12,
      image: null,
    });
  });
});
