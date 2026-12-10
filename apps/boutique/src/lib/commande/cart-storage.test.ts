import { loadCart, saveCart } from './cart-storage';

beforeEach(() => window.localStorage.clear());

describe('cart-storage', () => {
  it('panier vide : rien en localStorage', () => {
    expect(loadCart()).toEqual([]);
  });

  it('sauvegarde puis relit les mêmes articles', () => {
    saveCart([{ variantId: 'a', quantity: 2 }]);
    expect(loadCart()).toEqual([{ variantId: 'a', quantity: 2 }]);
  });

  it('ignore un contenu corrompu plutôt que de planter', () => {
    window.localStorage.setItem('panier', '{ pas du json valide');
    expect(loadCart()).toEqual([]);
  });

  it('écarte les entrées invalides (quantité nulle, négative ou absente)', () => {
    window.localStorage.setItem(
      'panier',
      JSON.stringify([
        { variantId: 'a', quantity: 2 },
        { variantId: 'b', quantity: 0 },
        { variantId: 'c', quantity: -1 },
        { variantId: 'd' },
        'pas-un-objet',
      ]),
    );
    expect(loadCart()).toEqual([{ variantId: 'a', quantity: 2 }]);
  });

  it('un autre format en localStorage (pas un tableau) vaut panier vide', () => {
    window.localStorage.setItem('panier', JSON.stringify({ oups: true }));
    expect(loadCart()).toEqual([]);
  });
});
