import { cleanup, render, screen } from '@testing-library/react';
import { CartBadge } from './CartBadge';

afterEach(cleanup);

describe('CartBadge', () => {
  it('ne rend rien à zéro', () => {
    const { container } = render(
      <CartBadge count={0} label="Panier vide" />,
    );
    expect(container).toBeEmptyDOMElement();
    expect(screen.queryByText('Panier vide')).toBeNull();
  });

  it('affiche le nombre et le libellé accessible', () => {
    render(<CartBadge count={3} label="Panier : 3 articles" />);
    expect(screen.getByText('3')).toHaveAttribute('aria-hidden', 'true');
    expect(screen.getByText('Panier : 3 articles')).toHaveClass('sr-only');
  });

  it('plafonne à « 99+ »', () => {
    render(<CartBadge count={120} label="Panier : 120 articles" />);
    expect(screen.getByText('99+')).toBeInTheDocument();
  });

  it('garde la pastille étroite', () => {
    render(<CartBadge count={100} label="Panier : 100 articles" />);
    expect(screen.getByText('99+')).toHaveClass('min-w-5');
  });
});
