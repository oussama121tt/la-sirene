import { cleanup, render } from '@testing-library/react';
import { ProductCardSkeleton } from './ProductCardSkeleton';

afterEach(cleanup);

describe('ProductCardSkeleton', () => {
  it('reste invisible pour les lecteurs d’écran', () => {
    const { container } = render(<ProductCardSkeleton />);
    expect(container.firstChild).toHaveAttribute('aria-hidden', 'true');
  });
});
