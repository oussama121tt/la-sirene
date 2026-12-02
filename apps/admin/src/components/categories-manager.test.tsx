import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CategoriesManager } from './categories-manager';

const { list, update } = vi.hoisted(() => ({
  list: vi.fn(),
  update: vi.fn(),
}));
vi.mock('../lib/categories', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../lib/categories')>()),
  categoriesApi: { list, update },
}));

describe('CategoriesManager', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    list.mockResolvedValue([
      {
        id: 'cat-1',
        type: 'FAMILY',
        parentId: null,
        name: 'Cannes',
        slug: 'cannes',
        intro: null,
        imageUrl: null,
        position: 0,
        isActive: true,
        productCount: 30,
        publishedProductCount: 23,
        children: [],
      },
    ]);
    update.mockResolvedValue({});
    vi.spyOn(window, 'confirm').mockReturnValue(false);
  });

  it('prévient avant de masquer les produits d’une famille', async () => {
    render(<CategoriesManager />);
    fireEvent.click(await screen.findByRole('tab', { name: 'Familles' }));
    fireEvent.click(
      await screen.findByRole('switch', { name: 'Catégorie Cannes active' }),
    );
    expect(window.confirm).toHaveBeenCalledWith(
      '23 produits publiés de cette catégorie seront masqués de la boutique. Continuer ?',
    );
    expect(update).not.toHaveBeenCalled();
  });
});
