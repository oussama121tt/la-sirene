import {
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';
import {
  CallbackRequestForm,
  type CallbackResult,
  type CallbackValues,
} from './CallbackRequestForm';

afterEach(cleanup);

describe('CallbackRequestForm', () => {
  it('refuse un numéro invalide', () => {
    const onSubmit = vi.fn(async (_values: CallbackValues) => ({
      ok: true as const,
    }));
    render(<CallbackRequestForm onSubmit={onSubmit} />);

    fireEvent.change(screen.getByLabelText('Téléphone'), {
      target: { value: '123' },
    });
    fireEvent.click(
      screen.getByRole('button', { name: 'Demander un rappel' }),
    );

    expect(onSubmit).not.toHaveBeenCalled();
    expect(
      screen.getByText(
        'Numéro invalide : 8 chiffres, par exemple 22 345 678.',
      ),
    ).toBeInTheDocument();
  });

  it('envoie les valeurs normalisées puis confirme', async () => {
    const onSubmit = vi.fn(async (_values: CallbackValues) => ({
      ok: true as const,
    }));
    render(<CallbackRequestForm onSubmit={onSubmit} />);

    fireEvent.change(screen.getByLabelText('Nom (facultatif)'), {
      target: { value: 'Amira' },
    });
    fireEvent.change(screen.getByLabelText('Téléphone'), {
      target: { value: '22 345 678' },
    });
    fireEvent.change(screen.getByLabelText('Créneau'), {
      target: { value: 'morning' },
    });
    fireEvent.change(screen.getByLabelText('Message (facultatif)'), {
      target: { value: 'Après 10 h.' },
    });
    fireEvent.click(
      screen.getByRole('button', { name: 'Demander un rappel' }),
    );

    expect(
      await screen.findByRole('status'),
    ).toHaveTextContent(
      'C’est noté, nous vous rappelons au +216 22 345 678.',
    );
    expect(onSubmit).toHaveBeenCalledWith({
      name: 'Amira',
      phone: '22345678',
      slot: 'morning',
      message: 'Après 10 h.',
    });
    expect(screen.queryByLabelText('Téléphone')).toBeNull();
  });

  it('affiche l’erreur du serveur', async () => {
    render(
      <CallbackRequestForm
        onSubmit={async () => ({
          ok: false,
          message: 'La boutique ne peut pas être jointe pour le moment.',
        })}
      />,
    );

    fireEvent.change(screen.getByLabelText('Téléphone'), {
      target: { value: '22345678' },
    });
    fireEvent.click(
      screen.getByRole('button', { name: 'Demander un rappel' }),
    );

    expect(
      await screen.findByText(
        'La boutique ne peut pas être jointe pour le moment.',
      ),
    ).toBeInTheDocument();
  });

  it('montre l’attente pendant l’envoi', async () => {
    let resolve: (result: CallbackResult) => void = () => undefined;
    const onSubmit = vi.fn(
      () =>
        new Promise<CallbackResult>((done) => {
          resolve = done;
        }),
    );
    render(<CallbackRequestForm onSubmit={onSubmit} />);

    fireEvent.change(screen.getByLabelText('Téléphone'), {
      target: { value: '22345678' },
    });
    fireEvent.click(
      screen.getByRole('button', { name: 'Demander un rappel' }),
    );

    expect(screen.getByRole('button', { name: 'Envoi…' })).toBeDisabled();

    resolve({ ok: true });
    expect(await screen.findByRole('status')).toBeInTheDocument();
  });
});
