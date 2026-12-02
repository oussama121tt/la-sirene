import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { AddToCartButton } from './AddToCartButton';

afterEach(cleanup);

describe('AddToCartButton', () => {
  it('appelle onClick à l’état normal', () => {
    const onClick = vi.fn();
    render(<AddToCartButton state="idle" onClick={onClick} />);

    const button = screen.getByRole('button', {
      name: 'Ajouter au panier',
    });
    expect(button).toBeEnabled();
    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('occupe toute la largeur et 52 px de haut', () => {
    render(<AddToCartButton state="idle" onClick={vi.fn()} />);
    const button = screen.getByRole('button', { name: 'Ajouter au panier' });
    expect(button).toHaveClass('w-full');
    expect(button).toHaveClass('min-h-13');
    expect(button).toHaveClass('bg-brand-orange-dark');
  });

  it('affiche un indicateur et se désactive pendant le chargement', () => {
    render(<AddToCartButton state="loading" onClick={vi.fn()} />);
    const button = screen.getByRole('button', {
      name: 'Ajouter au panier',
    });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute('aria-busy', 'true');
    expect(button.querySelector('span[aria-hidden="true"]')).not.toBeNull();
  });

  it('confirme l’ajout avec une coche', () => {
    const { container } = render(
      <AddToCartButton state="added" onClick={vi.fn()} />,
    );
    expect(
      screen.getByRole('button', { name: 'Ajouté au panier' }),
    ).toBeInTheDocument();
    expect(container.querySelector('svg')).toHaveAttribute(
      'aria-hidden',
      'true',
    );
  });

  it('affiche le libellé indisponible et se désactive', () => {
    render(<AddToCartButton state="disabled" onClick={vi.fn()} />);
    const button = screen.getByRole('button', { name: 'Indisponible' });
    expect(button).toBeDisabled();
    expect(button).not.toHaveClass('bg-brand-orange-dark');
  });

  it('accepte des libellés personnalisés', () => {
    render(
      <AddToCartButton
        state="idle"
        onClick={vi.fn()}
        label="Commander"
      />,
    );
    expect(
      screen.getByRole('button', { name: 'Commander' }),
    ).toBeInTheDocument();
  });
});
