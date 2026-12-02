import { describe, expect, it, vi } from 'vitest';
import { confirmHide, hiddenByCategory, hideWarning } from './confirm-hide';

describe('avertissement avant de masquer', () => {
  it('s’accorde avec le nombre', () => {
    expect(hideWarning(23, 'marque')).toBe(
      '23 produits publiés de cette marque seront masqués de la boutique. Continuer ?',
    );
    expect(hideWarning(1, 'catégorie')).toBe(
      '1 produit publié de cette catégorie sera masqué de la boutique. Continuer ?',
    );
  });

  it('ne demande rien quand rien ne serait masqué', () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    expect(confirmHide(0, 'marque')).toBe(true);
    expect(
      confirmHide(
        hiddenByCategory({ type: 'TECHNIQUE', publishedProductCount: 9 }),
        'catégorie',
      ),
    ).toBe(true);
    expect(confirm).not.toHaveBeenCalled();
    expect(confirmHide(2, 'marque')).toBe(false);
    confirm.mockRestore();
  });
});
