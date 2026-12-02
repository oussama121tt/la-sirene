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
    }));
    const { getMenu } = await import('./menu');
    await expect(getMenu()).resolves.toBeNull();
  });
});
