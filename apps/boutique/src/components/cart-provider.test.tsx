import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import { CartProvider, useCart, type CartContextValue } from './cart-provider';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  window.localStorage.clear();
});

function Probe({ onReady }: { onReady: (cart: CartContextValue) => void }) {
  const cart = useCart();
  onReady(cart);
  return (
    <div>
      <span data-testid="count">{cart.count}</span>
      <span data-testid="status">{cart.status}</span>
      <span data-testid="total">{cart.priced?.totals.total ?? ''}</span>
    </div>
  );
}

function mockFetch(priceResponse: unknown) {
  return vi.fn((url: string) => {
    if (String(url).endsWith('/api/csrf')) {
      return Promise.resolve(
        new Response(JSON.stringify({ csrfToken: 'jeton-test' }), {
          status: 200,
        }),
      );
    }
    return Promise.resolve(
      new Response(JSON.stringify(priceResponse), { status: 200 }),
    );
  });
}

describe('CartProvider', () => {
  it("part d'un panier vide sans appeler l'API", async () => {
    const fetchMock = mockFetch({});
    vi.stubGlobal('fetch', fetchMock);
    let cart!: CartContextValue;
    render(
      <CartProvider>
        <Probe onReady={(value) => (cart = value)} />
      </CartProvider>,
    );
    await waitFor(() => expect(screen.getByTestId('status').textContent).toBe('ready'));
    expect(cart.count).toBe(0);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('ajoute un article, recalcule via l’API, et met à jour la pastille', async () => {
    vi.stubGlobal(
      'fetch',
      mockFetch({
        items: [
          {
            id: 'v1',
            productHref: '/produits/x',
            name: 'Canne',
            brand: null,
            variantLabel: null,
            sku: 'SKU1',
            image: null,
            unitPrice: '10.000',
            quantity: 2,
            maxQuantity: 5,
            stockStatus: 'IN_STOCK',
          },
        ],
        totals: { subtotal: '20.000', deliveryFee: null, total: '20.000' },
        unknownIds: [],
        changed: false,
      }),
    );
    let cart!: CartContextValue;
    render(
      <CartProvider>
        <Probe onReady={(value) => (cart = value)} />
      </CartProvider>,
    );
    await waitFor(() => expect(screen.getByTestId('status').textContent).toBe('ready'));

    act(() => cart.add('v1', 2));

    await waitFor(() => expect(screen.getByTestId('total').textContent).toBe('20.000'));
    expect(screen.getByTestId('count').textContent).toBe('2');
  });

  it('retire silencieusement les identifiants que le serveur ne connaît plus', async () => {
    vi.stubGlobal(
      'fetch',
      mockFetch({
        items: [],
        totals: { subtotal: '0.000', deliveryFee: null, total: '0.000' },
        unknownIds: ['fantome'],
        changed: false,
      }),
    );
    let cart!: CartContextValue;
    render(
      <CartProvider>
        <Probe onReady={(value) => (cart = value)} />
      </CartProvider>,
    );
    await waitFor(() => expect(screen.getByTestId('status').textContent).toBe('ready'));

    act(() => cart.add('fantome', 1));

    await waitFor(() => expect(screen.getByTestId('count').textContent).toBe('0'));
    expect(cart.items).toEqual([]);
  });
});
