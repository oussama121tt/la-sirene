import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { PhoneLoginForm } from './PhoneLoginForm';

afterEach(cleanup);

const ok = () => vi.fn(async () => ({ ok: true as const }));

describe('PhoneLoginForm', () => {
  it('affiche le titre et l’explication', () => {
    render(<PhoneLoginForm onSubmit={ok()} />);
    expect(
      screen.getByRole('heading', { name: 'Connexion' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        'Recevez un code par SMS. Pas de mot de passe à retenir.',
      ),
    ).toBeInTheDocument();
    expect(screen.getByText('+216')).toBeInTheDocument();
  });

  it('préremplit le numéro', () => {
    render(<PhoneLoginForm onSubmit={ok()} initialPhone="22345678" />);
    expect(screen.getByLabelText('Téléphone')).toHaveValue('22345678');
  });

  it('refuse un numéro invalide sans appeler le serveur', () => {
    const onSubmit = ok();
    render(<PhoneLoginForm onSubmit={onSubmit} />);

    fireEvent.change(screen.getByLabelText('Téléphone'), {
      target: { value: '1234' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Recevoir le code' }));

    expect(onSubmit).not.toHaveBeenCalled();
    expect(
      screen.getByText('Numéro invalide : 8 chiffres, par exemple 22 345 678.'),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Téléphone')).toHaveAttribute(
      'aria-invalid',
      'true',
    );
  });

  it('envoie le numéro normalisé', async () => {
    const onSubmit = vi.fn(async (_phone: string) => ({ ok: true as const }));
    render(<PhoneLoginForm onSubmit={onSubmit} />);

    fireEvent.change(screen.getByLabelText('Téléphone'), {
      target: { value: '+216 22 345 678' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Recevoir le code' }));

    expect(await screen.findByRole('button', { name: 'Recevoir le code' }))
      .toBeInTheDocument();
    expect(onSubmit).toHaveBeenCalledWith('22345678');
  });

  it('affiche l’erreur renvoyée par le serveur', async () => {
    render(
      <PhoneLoginForm
        onSubmit={async () => ({
          ok: false,
          message: 'Trop de tentatives. Réessayez dans 5 minutes.',
        })}
      />,
    );

    fireEvent.change(screen.getByLabelText('Téléphone'), {
      target: { value: '22345678' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Recevoir le code' }));

    expect(
      await screen.findByText(
        'Trop de tentatives. Réessayez dans 5 minutes.',
      ),
    ).toBeInTheDocument();
  });

  it('affiche « Envoi… » pendant la requête', async () => {
    let resolve: ((value: { ok: true }) => void) | undefined;
    render(
      <PhoneLoginForm
        onSubmit={() =>
          new Promise((done) => {
            resolve = done;
          })
        }
      />,
    );

    fireEvent.change(screen.getByLabelText('Téléphone'), {
      target: { value: '22345678' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Recevoir le code' }));

    expect(
      await screen.findByRole('button', { name: 'Envoi…' }),
    ).toBeDisabled();
    resolve?.({ ok: true });
    expect(
      await screen.findByRole('button', { name: 'Recevoir le code' }),
    ).toBeEnabled();
  });
});
