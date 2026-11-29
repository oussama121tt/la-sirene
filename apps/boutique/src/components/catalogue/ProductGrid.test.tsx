import { cleanup, render, screen } from '@testing-library/react';
import { ProductGrid } from './ProductGrid';

afterEach(cleanup);

describe('ProductGrid', () => {
  it('rend une liste sémantique à deux colonnes minimum', () => {
    render(
      <ProductGrid>
        <li>Canne</li>
        <li>Moulinet</li>
      </ProductGrid>,
    );
    const list = screen.getByRole('list');
    expect(list).toHaveClass('grid-cols-2', 'xl:grid-cols-5');
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
  });
});
