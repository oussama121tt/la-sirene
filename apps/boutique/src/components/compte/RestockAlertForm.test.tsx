import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { RestockAlertForm } from './RestockAlertForm';

afterEach(cleanup);

describe('RestockAlertForm', () => {
  it('affiche le produit et la promesse d’un seul SMS', () => {
    render(
      <RestockAlertForm
        productName="Moulinet mer 6000"
        variantLabel="Taille 6000"
        onSubmit={async () => ({ ok: true })}
      />,
    );

    expect(screen.getByText('Moulinet mer 6000')).toBeInTheDocument();
    expect(screen.getByText('Taille 6000')).toBeInTheDocument();
    expect(
      screen.getByText('Prévenez-moi par SMS quand il revient.'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Un seul SMS, uniquement pour ce produit.'),
    ).toBeInTheDocument();
  });

  it('refuse un numéro invalide', () => {
    const onSubmit = vi.fn(async () => ({ ok: true as const }));
    render(
      <RestockAlertForm productName="Canne" onSubmit={onSubmit} />,
    );

    fireEvent.change(screen.getByLabelText('Téléphone'), {
      target: { value: '123' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Me prévenir' }));

    expect(onSubmit).not.toHaveBeenCalled();
    expect(
      screen.getByText('Numéro invalide : 8 chiffres, par exemple 22 345 678.'),
    ).toBeInTheDocument();
  });

  it('confirme l’inscription avec le numéro masqué', async () => {
    const onSubmit = vi.fn(async (_phone: string) => ({ ok: true as const }));
    render(
      <RestockAlertForm
        productName="Canne"
        defaultPhone="22 345 678"
        onSubmit={onSubmit}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Me prévenir' }));

    expect(
      await screen.findByText(
        'C’est noté : vous recevrez un SMS au +216 •• ••• 678.',
      ),
    ).toBeInTheDocument();
    expect(onSubmit).toHaveBeenCalledWith('22345678');
    expect(screen.queryByLabelText('Téléphone')).toBeNull();
  });

  it('affiche l’erreur du serveur', async () => {
    render(
      <RestockAlertForm
        productName="Canne"
        defaultPhone="22345678"
        onSubmit={async () => ({
          ok: false,
          message: 'Impossible d’enregistrer l’alerte.',
        })}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Me prévenir' }));

    expect(
      await screen.findByText('Impossible d’enregistrer l’alerte.'),
    ).toBeInTheDocument();
  });
});
