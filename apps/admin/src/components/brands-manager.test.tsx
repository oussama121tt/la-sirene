import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BrandsManager } from './brands-manager';

const { list, update } = vi.hoisted(() => ({
  list: vi.fn(),
  update: vi.fn(),
}));
vi.mock('../lib/brands', () => ({ brandsApi: { list, update } }));

describe('BrandsManager', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    list.mockResolvedValue([
      {
        id: 'brand-1',
        name: 'Akami',
        slug: 'akami',
        logoUrl: null,
        isActive: true,
        position: 0,
        productCount: 28,
        publishedProductCount: 23,
      },
    ]);
    update.mockResolvedValue({});
    vi.spyOn(window, 'confirm').mockReturnValue(false);
  });

  it('demande confirmation avec le nombre publié et annule la désactivation', async () => {
    render(<BrandsManager />);
    const toggle = await screen.findByRole('switch', {
      name: 'Marque Akami active',
    });
    fireEvent.click(toggle);
    expect(window.confirm).toHaveBeenCalledWith(
      '23 produits publiés de cette marque seront masqués de la boutique. Continuer ?',
    );
    expect(update).not.toHaveBeenCalled();
  });

  it('désactive après confirmation', async () => {
    vi.mocked(window.confirm).mockReturnValue(true);
    render(<BrandsManager />);
    fireEvent.click(
      await screen.findByRole('switch', { name: 'Marque Akami active' }),
    );
    await waitFor(() =>
      expect(update).toHaveBeenCalledWith('brand-1', { isActive: false }),
    );
  });
});
