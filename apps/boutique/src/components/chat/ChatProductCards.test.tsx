import { cleanup, render, screen } from '@testing-library/react';
import type { ProductCardData } from '../catalogue/types';
import { ChatProductCards } from './ChatProductCards';

afterEach(cleanup);

function product(index: number): ProductCardData {
  return {
    href: `/produit/${index}`,
    name: `Canne numéro ${index}`,
    price: '189.900',
    stockStatus: 'IN_STOCK',
  };
}

describe('ChatProductCards', () => {
  it('affiche le nom, le prix, le stock et la fiche', () => {
    render(<ChatProductCards products={[product(1)]} />);

    expect(screen.getByText('Canne numéro 1')).toBeInTheDocument();
    expect(screen.getAllByText(/189,900/).length).toBeGreaterThan(0);
    expect(screen.getByText('En stock')).toBeInTheDocument();
    expect(screen.getByRole('link')).toHaveAttribute('href', '/produit/1');
  });

  it('limite la liste à six produits', () => {
    render(
      <ChatProductCards
        products={Array.from({ length: 7 }, (_, index) => product(index + 1))}
      />,
    );
    expect(screen.getAllByRole('listitem')).toHaveLength(6);
  });
});
