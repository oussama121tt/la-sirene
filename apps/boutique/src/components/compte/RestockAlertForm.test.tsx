import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { RestockAlertForm } from './RestockAlertForm';

afterEach(cleanup);

describe('RestockAlertForm', () => {
  it('affiche le produit et la promesse d’un seul e-mail', () => {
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
      screen.getByText('Prévenez-moi par e-mail quand il revient.'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Un seul e-mail, uniquement pour ce produit.'),
    ).toBeInTheDocument();
  });

  it('refuse une adresse invalide', () => {
    const onSubmit = vi.fn(async () => ({ ok: true as const }));
    render(<RestockAlertForm productName="Canne" onSubmit={onSubmit} />);

    fireEvent.change(screen.getByLabelText('E-mail'), {
      target: { value: 'pas-une-adresse' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Me prévenir' }));

    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByText('Adresse e-mail invalide.')).toBeInTheDocument();
  });

  it('confirme l’inscription avec l’adresse masquée', async () => {
    const onSubmit = vi.fn(async (_email: string) => ({ ok: true as const }));
    render(
      <RestockAlertForm
        productName="Canne"
        defaultEmail="Amira@Example.com"
        onSubmit={onSubmit}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Me prévenir' }));

    expect(
      await screen.findByText(
        'C’est noté : vous recevrez un e-mail à a•••@example.com.',
      ),
    ).toBeInTheDocument();
    expect(onSubmit).toHaveBeenCalledWith('amira@example.com');
    expect(screen.queryByLabelText('E-mail')).toBeNull();
  });

  it('affiche l’erreur du serveur', async () => {
    render(
      <RestockAlertForm
        productName="Canne"
        defaultEmail="amira@example.com"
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
