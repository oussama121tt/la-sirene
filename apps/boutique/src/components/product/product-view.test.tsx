import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';
import type { ReactElement } from 'react';
import type { ProductData } from '../../lib/api/types';
import { CartProvider } from '../cart-provider';
import { ShopProvider } from '../shop-provider';
import { Description, ProductView } from './product-view';

const replace = vi.fn();
vi.mock('next/navigation', () => ({ useRouter: () => ({ replace }) }));

function renderProduct(node: ReactElement) {
  return render(<CartProvider>{node}</CartProvider>);
}

afterEach(() => {
  cleanup();
  replace.mockClear();
});

const variant = (
  sku: string,
  attributes: Record<string, unknown>,
  price: string,
  stockStatus: ProductData['variants'][number]['stockStatus'] = 'IN_STOCK',
): ProductData['variants'][number] => ({
  id: sku,
  sku,
  label: sku,
  attributes,
  attributesFormatted: [{ label: 'Taille', value: String(attributes.taille) }],
  price,
  compareAtPrice: null,
  stockStatus,
});

const product = (
  variants: ProductData['variants'],
  extra: Partial<ProductData> = {},
): ProductData => ({
  id: 'p1',
  name: 'Turlutte test',
  slug: 'turlutte-test',
  shortDescription: null,
  description: 'Texte\n\n- un\n- deux',
  brand: { name: 'Sele', slug: 'sele' },
  family: {
    name: 'Turluttes',
    slug: 'turluttes',
    parents: [],
    universe: null,
  },
  techniques: [],
  images: [],
  attributes: [{ label: 'Nage', value: 'Coulant' }],
  axes: [
    {
      key: 'taille',
      label: 'Taille',
      options: [
        { value: 2.5 as never, label: '2,5' },
        { value: 3 as never, label: '3' },
      ],
    },
  ],
  variants,
  price: '10.000',
  priceMax: '20.000',
  stockStatus: 'IN_STOCK',
  seo: { title: 't', description: 'd' },
  reviews: {
    average: 0,
    count: 0,
    distribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
  },
  ...extra,
});

/** Position du bouton principal par rapport au haut de l'écran. */
let bottom = 500;
beforeEach(() => {
  bottom = 500;
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(
    () => ({ bottom }) as DOMRect,
  );
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    callback(0);
    return 1;
  });
});
afterEach(() => vi.restoreAllMocks());

const scrollTo = (value: number) =>
  act(() => {
    bottom = value;
    window.dispatchEvent(new Event('scroll'));
  });

describe('Description', () => {
  it('affiche les balises telles quelles, jamais en HTML', () => {
    const { container } = render(
      <Description
        text={'<img src=x onerror=alert(1)> <b>gras</b>\n\n- <i>a</i>'}
      />,
    );
    expect(container.querySelector('img, b, i, script')).toBeNull();
    expect(container).toHaveTextContent(
      '<img src=x onerror=alert(1)> <b>gras</b>',
    );
    expect(screen.getByRole('listitem')).toHaveTextContent('<i>a</i>');
  });
});

describe('ProductView', () => {
  const two = [
    variant('A', { taille: 2.5 }, '20.000'),
    variant('B', { taille: 3 }, '15.000'),
  ];

  it('choisit la variante par défaut : la moins chère en stock', () => {
    renderProduct(<ProductView product={product(two)} initialSku={null} />);
    expect(screen.getByText('Réf. B')).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: '3' })).toBeChecked();
  });

  it('prend la variante de ?v= et ignore un code inconnu', () => {
    const { unmount } = renderProduct(
      <ProductView product={product(two)} initialSku="A" />,
    );
    expect(screen.getByText('Réf. A')).toBeInTheDocument();
    unmount();
    renderProduct(<ProductView product={product(two)} initialSku="ZZZ" />);
    expect(screen.getByText('Réf. B')).toBeInTheDocument();
  });

  it('change de variante et met ?v= dans l’adresse', () => {
    renderProduct(<ProductView product={product(two)} initialSku={null} />);
    fireEvent.click(screen.getByRole('radio', { name: '2,5' }));
    expect(screen.getByText('Réf. A')).toBeInTheDocument();
    expect(replace).toHaveBeenCalledWith('?v=A', { scroll: false });
  });

  it('n’affiche pas de sélecteur sans déclinaison', () => {
    renderProduct(
      <ProductView
        product={product([variant('A', {}, '5.000')], { axes: [] })}
        initialSku={null}
      />,
    );
    expect(screen.queryByRole('radiogroup')).toBeNull();
  });

  it('propose d’appeler pour la date de retour en cas de rupture', () => {
    renderProduct(
      <ShopProvider value={{ name: 'La Sirène', phone: '+21622345678' }}>
        <ProductView
          product={product([
            variant('A', { taille: 2.5 }, '20.000', 'OUT_OF_STOCK'),
          ])}
          initialSku={null}
        />
      </ShopProvider>,
    );
    expect(
      screen.getAllByRole('link', {
        name: 'Appelez-nous pour connaître la date de retour',
      }).length,
    ).toBeGreaterThan(0);
    expect(screen.queryByText(/Indiquez la référence/)).toBeNull();
  });

  it('sans numéro dans les réglages, aucune action d’appel', () => {
    renderProduct(<ProductView product={product(two)} initialSku={null} />);
    expect(screen.queryByRole('link', { name: /Commander/ })).toBeNull();
    expect(screen.queryByText(/Indiquez la référence/)).toBeNull();
  });

  it('montre en information un axe à une seule valeur, sans sélecteur', () => {
    renderProduct(
      <ProductView
        product={product([variant('A', { taille: 3 }, '5.000')], {
          axes: [
            {
              key: 'taille',
              label: 'Taille',
              options: [{ value: 3 as never, label: '3,0' }],
            },
          ],
        })}
        initialSku={null}
      />,
    );
    expect(screen.queryByRole('radiogroup')).toBeNull();
    expect(screen.getByText(/Taille :/)).toHaveTextContent('Taille : 3,0');
  });

  it('écoute le défilement en passif, une mise à jour par image', () => {
    const add = vi.spyOn(window, 'addEventListener');
    const queue = new Map<number, FrameRequestCallback>();
    let next = 1;
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
      queue.set(next, callback);
      return next++;
    });
    vi.stubGlobal('cancelAnimationFrame', (id: number) => queue.delete(id));
    renderProduct(<ProductView product={product(two)} initialSku={null} />);

    const scroll = add.mock.calls.find(([type]) => type === 'scroll');
    expect(scroll?.[2]).toEqual({ passive: true });

    queue.clear();
    bottom = -20;
    for (let event = 0; event < 5; event += 1) {
      window.dispatchEvent(new Event('scroll'));
    }
    // Cinq événements, une seule mise à jour en attente.
    expect(queue.size).toBe(1);
    act(() => queue.forEach((callback) => callback(0)));
    expect(screen.getByTestId('barre-fixe')).not.toHaveAttribute('inert');
  });

  it('montre la barre fixe quand le bouton sort par le haut', () => {
    renderProduct(<ProductView product={product(two)} initialSku={null} />);
    const bar = screen.getByTestId('barre-fixe');
    expect(bar).toHaveAttribute('inert');
    scrollTo(-10);
    expect(bar).not.toHaveAttribute('inert');
    scrollTo(300);
    expect(bar).toHaveAttribute('inert');
  });
});
