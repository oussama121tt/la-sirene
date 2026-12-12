// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { BrandsData, CategoriesData } from './api/types';
import { toMenu } from './menu';

const category = (
  type: 'FAMILY' | 'TECHNIQUE',
  name: string,
  slug: string,
  children: CategoriesData = [],
): CategoriesData[number] => ({
  type,
  name,
  slug,
  intro: null,
  imageUrl: slug === 'spinning' ? { '400': 'http://api/s.webp' } : null,
  productCount: 3,
  children,
});

describe('données du menu', () => {
  it('range les familles par univers, avec leurs sous-familles', () => {
    const categories = [
      category('TECHNIQUE', 'Spinning', 'spinning'),
      category('FAMILY', 'Leurres', 'leurres', [
        category('FAMILY', 'Jigs', 'jigs'),
      ]),
      category('FAMILY', 'Tentes', 'tentes'),
    ];
    const card = (name: string, slug: string) => ({
      name,
      slug,
      image: null,
      productCount: 1,
    });
    const menu = toMenu(
      categories,
      [],
      [
        {
          name: 'Pêche',
          slug: 'peche',
          intro: null,
          image: null,
          productCount: 1,
          families: [card('Leurres', 'leurres')],
          techniques: [card('Spinning', 'spinning')],
        },
        {
          name: 'Camping',
          slug: 'camping',
          intro: null,
          image: null,
          productCount: 1,
          families: [card('Tentes', 'tentes')],
          techniques: [],
        },
      ],
    );
    expect(menu.universes.map((u) => u.slug)).toEqual(['peche', 'camping']);
    expect(menu.universes[0].families).toEqual([
      {
        name: 'Leurres',
        slug: 'leurres',
        children: [{ name: 'Jigs', slug: 'jigs' }],
      },
    ]);
    expect(menu.universes[0].techniques.map((t) => t.slug)).toEqual([
      'spinning',
    ]);
    // Seul Pêche a des techniques.
    expect(menu.universes[1].techniques).toEqual([]);
  });

  afterEach(() => vi.resetModules());

  it('sépare techniques et familles, et garde les sous-familles', () => {
    const categories = [
      category('TECHNIQUE', 'Spinning', 'spinning'),
      category('FAMILY', 'Leurres', 'leurres', [
        category('FAMILY', 'Jigs', 'jigs'),
        category('FAMILY', 'Turluttes', 'turluttes'),
      ]),
      category('FAMILY', 'Cannes', 'cannes'),
    ];
    const brands: BrandsData = [
      { name: 'Akami', slug: 'akami', logoUrl: { '400': 'x' } },
    ];
    expect(toMenu(categories, brands)).toEqual({
      universes: [],
      techniques: [
        {
          name: 'Spinning',
          slug: 'spinning',
          image: { '400': 'http://api/s.webp' },
        },
      ],
      families: [
        {
          name: 'Leurres',
          slug: 'leurres',
          children: [
            { name: 'Jigs', slug: 'jigs' },
            { name: 'Turluttes', slug: 'turluttes' },
          ],
        },
        { name: 'Cannes', slug: 'cannes', children: [] },
      ],
      // Rien de plus que le nécessaire : le logo n'est pas dans le menu.
      brands: [{ name: 'Akami', slug: 'akami' }],
    });
  });

  it('une panne du catalogue laisse le menu sans catalogue, sans erreur', async () => {
    vi.doMock('next/server', () => ({ connection: async () => undefined }));
    vi.doMock('./api', () => ({
      getCategories: () => Promise.reject(new Error('panne')),
      getBrands: () => Promise.resolve([]),
      getUniverses: () => Promise.resolve([]),
    }));
    const { getMenu } = await import('./menu');
    await expect(getMenu()).resolves.toBeNull();
  });
});
