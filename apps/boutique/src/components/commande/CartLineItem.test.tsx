import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { CartLine } from './types';
import { CartLineItem } from './CartLineItem';

afterEach(cleanup);

const LINE: CartLine = {
  id: 'ligne-1',
  productHref: '/produits/canne-horizon',
  name: 'Canne Horizon 4,20 m',
  brand: 'Démo Horizon',
  variantLabel: 'Longueur 4,20 m',
  sku: 'CAN-HOR-420',
  image: null,
  unitPrice: '19.900',
  quantity: 3,
  maxQuantity: 5,
  stockStatus: 'IN_STOCK',
};

describe('CartLineItem', () => {
  it('affiche le produit, le prix unitaire et le total de la ligne', () => {
    render(
      <CartLineItem
        line={LINE}
        onQuantityChange={vi.fn()}
        onRemove={vi.fn()}
      />,
    );

    expect(
      screen.getByRole('link', { name: 'Canne Horizon 4,20 m' }),
    ).toHaveAttribute('href', LINE.productHref);
    expect(screen.getByText('Démo Horizon')).toBeInTheDocument();
    expect(screen.getByText('Longueur 4,20 m')).toBeInTheDocument();
    expect(screen.getByText('Réf. CAN-HOR-420')).toBeInTheDocument();
    expect(screen.getByText('19,900 DT')).toBeInTheDocument();
    expect(screen.getByText('59,700 DT')).toBeInTheDocument();
  });

  it('transmet le changement de quantité et le retrait', () => {
    const onQuantityChange = vi.fn();
    const onRemove = vi.fn();
    render(
      <CartLineItem
        line={LINE}
        onQuantityChange={onQuantityChange}
        onRemove={onRemove}
      />,
    );

    fireEvent.click(
      screen.getByRole('button', { name: 'Augmenter la quantité' }),
    );
    expect(onQuantityChange).toHaveBeenCalledWith(4);

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Retirer Canne Horizon 4,20 m du panier',
      }),
    );
    expect(onRemove).toHaveBeenCalledTimes(1);
  });

  it('signale une quantité supérieure au stock, avec le bon accord', () => {
    const { rerender } = render(
      <CartLineItem
        line={{ ...LINE, quantity: 9, maxQuantity: 2 }}
        onQuantityChange={vi.fn()}
        onRemove={vi.fn()}
      />,
    );
    expect(screen.getByText('Plus que 2 disponibles')).toBeInTheDocument();

    rerender(
      <CartLineItem
        line={{ ...LINE, quantity: 2, maxQuantity: 1 }}
        onQuantityChange={vi.fn()}
        onRemove={vi.fn()}
      />,
    );
    expect(screen.getByText('Plus que 1 disponible')).toBeInTheDocument();
  });

  it('retire le sélecteur et atténue un produit en rupture', () => {
    render(
      <CartLineItem
        line={{ ...LINE, stockStatus: 'OUT_OF_STOCK' }}
        onQuantityChange={vi.fn()}
        onRemove={vi.fn()}
      />,
    );

    expect(
      screen.getByText("Ce produit n'est plus disponible"),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Augmenter la quantité' }),
    ).toBeNull();
    expect(
      screen.getByRole('button', {
        name: 'Retirer Canne Horizon 4,20 m du panier',
      }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Plus que/)).toBeNull();
  });

  it('marque la ligne occupée', () => {
    const { container } = render(
      <CartLineItem
        line={LINE}
        onQuantityChange={vi.fn()}
        onRemove={vi.fn()}
        busy
      />,
    );
    const article = container.querySelector('article');
    expect(article).toHaveAttribute('aria-busy', 'true');
    expect(article).toHaveClass('opacity-60');
  });

  it('affiche une image quand elle est fournie', () => {
    render(
      <CartLineItem
        line={{
          ...LINE,
          image: {
            urls: { '400': '/400.jpg', '800': '/800.jpg', '1600': '/1600.jpg' },
            alt: 'Canne Horizon',
            width: 400,
            height: 400,
          },
        }}
        onQuantityChange={vi.fn()}
        onRemove={vi.fn()}
      />,
    );
    expect(screen.getByRole('img', { name: 'Canne Horizon' })).toHaveAttribute(
      'src',
      '/400.jpg',
    );
  });
});
