import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { AssociatedProducts } from './associated-products';

const add = vi.fn();
vi.mock('../cart-provider', () => ({ useCart: () => ({ add }) }));

afterEach(() => {
  cleanup();
  add.mockClear();
});

const item = (name: string, variantId: string | null) => ({
  href: `/produit/${name}`,
  name,
  price: '10.000',
  stockStatus: 'IN_STOCK' as const,
  variantId,
});

describe('AssociatedProducts', () => {
  it('ne montre rien sans suggestion', () => {
    const { container } = render(<AssociatedProducts items={[]} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('ajoute directement au panier un article à une seule déclinaison', () => {
    render(<AssociatedProducts items={[item('leurre', 'v1')]} />);
    expect(
      screen.getByRole('region', { name: 'Souvent achetés ensemble' }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter' }));
    expect(add).toHaveBeenCalledWith('v1');
    expect(screen.getByText('Ajouté au panier')).toBeInTheDocument();
  });

  it('renvoie vers la fiche quand il faut choisir une déclinaison', () => {
    render(<AssociatedProducts items={[item('canne', null)]} />);
    expect(screen.queryByRole('button', { name: 'Ajouter' })).toBeNull();
    expect(
      screen.getByRole('link', { name: 'Choisir une option' }),
    ).toHaveAttribute('href', '/produit/canne');
  });
});

describe('AssociatedProducts : double appui', () => {
  it('un second appui pendant « Ajouté » n’ajoute pas une deuxième fois', () => {
    render(<AssociatedProducts items={[item('leurre', 'v1')]} />);
    const button = screen.getByRole('button', { name: 'Ajouter' });
    fireEvent.click(button);
    fireEvent.click(screen.getByRole('button', { name: /Ajouté/ }));
    expect(add).toHaveBeenCalledTimes(1);
  });
});
