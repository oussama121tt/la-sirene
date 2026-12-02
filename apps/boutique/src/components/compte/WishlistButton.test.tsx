import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { WishlistButton } from './WishlistButton';

afterEach(cleanup);

describe('WishlistButton', () => {
  it('annonce l’ajout quand le produit n’est pas dans la liste', () => {
    render(
      <WishlistButton
        active={false}
        productName="Canne Horizon"
        onToggle={async () => undefined}
      />,
    );

    const button = screen.getByRole('button', {
      name: 'Ajouter Canne Horizon à ma liste d’envies',
    });
    expect(button).toHaveAttribute('aria-pressed', 'false');
    expect(button.querySelector('svg')).toHaveAttribute('fill', 'none');
  });

  it('annonce le retrait quand le produit est déjà dans la liste', () => {
    render(
      <WishlistButton
        active
        productName="Canne Horizon"
        onToggle={async () => undefined}
      />,
    );

    expect(
      screen.getByRole('button', {
        name: 'Retirer Canne Horizon de ma liste d’envies',
      }),
    ).toHaveAttribute('aria-pressed', 'true');
  });

  it('appelle onToggle et se désactive pendant l’appel', async () => {
    let resolve: (() => void) | undefined;
    const onToggle = vi.fn(
      () =>
        new Promise<void>((done) => {
          resolve = done;
        }),
    );
    render(
      <WishlistButton
        active={false}
        productName="Moulinet 6000"
        onToggle={onToggle}
      />,
    );

    fireEvent.click(screen.getByRole('button'));
    expect(onToggle).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button')).toBeDisabled();

    resolve?.();
    expect(await screen.findByRole('button')).toBeEnabled();
  });
});
