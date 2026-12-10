import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { VerifyCodeForm } from './VerifyCodeForm';

afterEach(cleanup);

describe('VerifyCodeForm', () => {
  it('appelle onSubmit une fois les 6 chiffres saisis', async () => {
    const onSubmit = vi.fn(async () => ({ ok: true as const }));
    render(
      <VerifyCodeForm email="amira@example.tn" onSubmit={onSubmit} onResend={vi.fn()} />,
    );
    fireEvent.change(screen.getByLabelText('Code reçu par e-mail'), {
      target: { value: '123456' },
    });
    await vi.waitFor(() => expect(onSubmit).toHaveBeenCalledWith('123456'));
  });

  it('affiche l’erreur et vide le champ', async () => {
    const onSubmit = vi.fn(async () => ({ ok: false as const, message: 'Code incorrect ou expiré.' }));
    render(
      <VerifyCodeForm email="amira@example.tn" onSubmit={onSubmit} onResend={vi.fn()} />,
    );
    fireEvent.change(screen.getByLabelText('Code reçu par e-mail'), {
      target: { value: '000000' },
    });
    expect(await screen.findByText('Code incorrect ou expiré.')).toBeInTheDocument();
    expect(screen.getByLabelText('Code reçu par e-mail')).toHaveValue('');
  });

  it('renvoie le code sur demande', async () => {
    const onResend = vi.fn(async () => undefined);
    render(
      <VerifyCodeForm email="amira@example.tn" onSubmit={vi.fn()} onResend={onResend} />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Renvoyer le code' }));
    await vi.waitFor(() => expect(onResend).toHaveBeenCalled());
  });
});
