import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import type { CartLine } from './types';
import { AddedToCartSheet } from './AddedToCartSheet';

// jsdom ne sait pas ouvrir un <dialog> : on reproduit l'essentiel.
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function () {
    if (this.hasAttribute('open')) {
      this.removeAttribute('open');
      this.dispatchEvent(new Event('close'));
    }
  };
});

afterEach(cleanup);

const LINE: CartLine = {
  id: 'ligne-1',
  productHref: '/produits/canne-horizon',
  name: 'Canne Horizon 4,20 m',
  variantLabel: 'Longueur 4,20 m',
  sku: 'CAN-HOR-420',
  image: null,
  unitPrice: '19.900',
  quantity: 2,
  maxQuantity: 5,
  stockStatus: 'IN_STOCK',
};

describe('AddedToCartSheet', () => {
  it('s’ouvre et affiche la ligne ajoutée', () => {
    const { rerender } = render(
      <AddedToCartSheet
        open={false}
        onClose={vi.fn()}
        line={LINE}
        cartCount={3}
      />,
    );
    const dialog = screen.getByRole('dialog', { hidden: true });
    expect(dialog).toHaveProperty('open', false);

    rerender(
      <AddedToCartSheet
        open
        onClose={vi.fn()}
        line={LINE}
        cartCount={3}
      />,
    );

    expect(dialog).toHaveProperty('open', true);
    expect(screen.getByText('Ajouté au panier')).toBeInTheDocument();
    expect(screen.getByText(LINE.name)).toBeInTheDocument();
    expect(screen.getByText('Longueur 4,20 m')).toBeInTheDocument();
    expect(screen.getByText('Quantité : 2')).toBeInTheDocument();
    expect(screen.getByText('39,800 DT')).toBeInTheDocument();
    expect(screen.getByText('Panier : 3 articles')).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Voir le panier' }),
    ).toHaveAttribute('href', '/panier');
  });

  it('accorde « article » au singulier', () => {
    render(
      <AddedToCartSheet
        open
        onClose={vi.fn()}
        line={LINE}
        cartCount={1}
      />,
    );
    expect(screen.getByText('Panier : 1 article')).toBeInTheDocument();
  });

  it('place le focus sur « Voir le panier », puis le rend', async () => {
    const trigger = document.createElement('button');
    document.body.append(trigger);
    trigger.focus();
    expect(document.activeElement).toBe(trigger);

    const { rerender } = render(
      <AddedToCartSheet
        open
        onClose={vi.fn()}
        line={LINE}
        cartCount={1}
      />,
    );

    const cartLink = screen.getByRole('link', { name: 'Voir le panier' });
    await waitFor(() => expect(document.activeElement).toBe(cartLink));

    rerender(
      <AddedToCartSheet
        open={false}
        onClose={vi.fn()}
        line={LINE}
        cartCount={1}
      />,
    );

    await waitFor(() => expect(document.activeElement).toBe(trigger));
    trigger.remove();
  });

  it('se ferme avec « Continuer mes achats »', () => {
    const onClose = vi.fn();
    render(
      <AddedToCartSheet
        open
        onClose={onClose}
        line={LINE}
        cartCount={1}
      />,
    );

    fireEvent.click(
      screen.getByRole('button', { name: 'Continuer mes achats' }),
    );
    expect(onClose).toHaveBeenCalled();
    expect(
      screen.getByRole('dialog', { hidden: true }),
    ).toHaveProperty('open', false);
  });

  it('se ferme en touchant le fond', () => {
    const onClose = vi.fn();
    render(
      <AddedToCartSheet
        open
        onClose={onClose}
        line={LINE}
        cartCount={1}
      />,
    );

    fireEvent.click(screen.getByRole('dialog', { hidden: true }));
    expect(onClose).toHaveBeenCalled();
  });
});
