import { cleanup, render, screen } from '@testing-library/react';
import { CheckoutSteps } from './CheckoutSteps';

afterEach(cleanup);

describe('CheckoutSteps', () => {
  it('marque l’étape courante et coche les précédentes', () => {
    const { container } = render(<CheckoutSteps current={2} />);

    expect(
      screen.getByText('Livraison').closest('li'),
    ).toHaveAttribute('aria-current', 'step');
    expect(screen.getByText('Panier').closest('li')).not.toHaveAttribute(
      'aria-current',
    );
    expect(screen.getByText('Confirmation').closest('li')).not.toHaveAttribute(
      'aria-current',
    );
    // L'étape 1 est franchie : sa coche remplace le numéro.
    expect(container.querySelector('svg')).not.toBeNull();
    expect(screen.queryByText('1')).toBeNull();
    expect(screen.getByText('2')).toBeInTheDocument();
    expect(screen.getByText('3')).toBeInTheDocument();
  });

  it('affiche les trois étapes dans une liste ordonnée', () => {
    render(<CheckoutSteps current={1} />);
    const list = screen.getByRole('list');
    expect(list.tagName).toBe('OL');
    expect(screen.getAllByRole('listitem')).toHaveLength(3);
    expect(
      screen.getByText('Panier').closest('li'),
    ).toHaveAttribute('aria-current', 'step');
  });

  it('ne coche rien à la dernière étape', () => {
    const { container } = render(<CheckoutSteps current={3} />);
    expect(
      screen.getByText('Confirmation').closest('li'),
    ).toHaveAttribute('aria-current', 'step');
    expect(container.querySelectorAll('svg')).toHaveLength(2);
  });
});
