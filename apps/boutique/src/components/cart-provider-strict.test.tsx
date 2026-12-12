// Le mode strict de React (pnpm dev) exécute deux fois les fonctions de mise à
// jour d'état : un ajout au panier ne doit pourtant compter qu'un seul article.
import { act, cleanup, render } from '@testing-library/react';
import { StrictMode } from 'react';
import { CartProvider, useCart, type CartContextValue } from './cart-provider';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  window.localStorage.clear();
});

const stored = () => JSON.parse(window.localStorage.getItem('panier') ?? '[]');

function setup(initial?: unknown) {
  if (initial) window.localStorage.setItem('panier', JSON.stringify(initial));
  vi.stubGlobal(
    'fetch',
    vi.fn(() =>
      Promise.resolve(
        new Response(
          JSON.stringify({
            items: [],
            totals: {},
            unknownIds: [],
            changed: false,
          }),
          { status: 200 },
        ),
      ),
    ),
  );
  let cart!: CartContextValue;
  function Probe() {
    cart = useCart();
    return <span data-testid="count">{cart.count}</span>;
  }
  render(
    <StrictMode>
      <CartProvider>
        <Probe />
      </CartProvider>
    </StrictMode>,
  );
  return () => cart;
}

describe('CartProvider en mode strict', () => {
  it('ajouter un article en ajoute un seul (quantité 1, pastille, localStorage)', async () => {
    const cart = setup();
    await act(async () => {
      cart().add('v1');
    });
    expect(cart().items).toEqual([{ variantId: 'v1', quantity: 1 }]);
    expect(cart().count).toBe(1);
    expect(stored()).toEqual([{ variantId: 'v1', quantity: 1 }]);
  });

  it('ajouter deux fois le même article donne 2, pas 3 ni 4', async () => {
    const cart = setup();
    await act(async () => {
      cart().add('v1');
    });
    await act(async () => {
      cart().add('v1');
    });
    expect(cart().count).toBe(2);
    expect(stored()).toEqual([{ variantId: 'v1', quantity: 2 }]);
  });

  it('deux ajouts dans le même appui sont deux ajouts, pas quatre', async () => {
    const cart = setup();
    await act(async () => {
      cart().add('v1');
      cart().add('v1');
    });
    expect(cart().count).toBe(2);
    expect(stored()).toEqual([{ variantId: 'v1', quantity: 2 }]);
  });

  it('modifier la quantité fixe la valeur demandée', async () => {
    const cart = setup([{ variantId: 'v1', quantity: 2 }]);
    await act(async () => {
      cart().setQuantity('v1', 3);
    });
    expect(cart().count).toBe(3);
    expect(stored()).toEqual([{ variantId: 'v1', quantity: 3 }]);
  });

  it('retirer un article le retire une seule fois et laisse les autres', async () => {
    const cart = setup([
      { variantId: 'v1', quantity: 1 },
      { variantId: 'v2', quantity: 4 },
    ]);
    await act(async () => {
      cart().remove('v1');
    });
    expect(cart().items).toEqual([{ variantId: 'v2', quantity: 4 }]);
    expect(stored()).toEqual([{ variantId: 'v2', quantity: 4 }]);
  });

  it('un événement « storage » d’un autre onglet remplace le panier sans l’additionner', async () => {
    const cart = setup([{ variantId: 'v1', quantity: 1 }]);
    window.localStorage.setItem(
      'panier',
      JSON.stringify([{ variantId: 'v1', quantity: 5 }]),
    );
    await act(async () => {
      window.dispatchEvent(new StorageEvent('storage', { key: 'panier' }));
    });
    expect(cart().count).toBe(5);
  });
});
