import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { EmailChangeForm } from './EmailChangeForm';

afterEach(cleanup);

describe('EmailChangeForm', () => {
  it('demande puis confirme avec un code', async () => {
    const onRequest = vi.fn(async () => ({ ok: true as const }));
    const onConfirm = vi.fn(async () => ({ ok: true as const }));
    render(<EmailChangeForm onRequest={onRequest} onConfirm={onConfirm} />);

    fireEvent.change(screen.getByLabelText('Nouvelle adresse e-mail'), {
      target: { value: 'nouvelle@example.tn' },
    });
    fireEvent.change(screen.getByLabelText('Mot de passe actuel'), {
      target: { value: 'MotDePasse1' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Recevoir un code' }));
    await vi.waitFor(() =>
      expect(onRequest).toHaveBeenCalledWith('nouvelle@example.tn', 'MotDePasse1'),
    );

    const code = await screen.findByLabelText('Code reçu par e-mail');
    fireEvent.change(code, { target: { value: '123456' } });
    await vi.waitFor(() => expect(onConfirm).toHaveBeenCalledWith('123456'));
    expect(await screen.findByText('Adresse e-mail changée.')).toBeInTheDocument();
  });

  it('affiche l’erreur de la demande', async () => {
    const onRequest = vi.fn(async () => ({ ok: false as const, message: 'Mot de passe incorrect.' }));
    render(<EmailChangeForm onRequest={onRequest} onConfirm={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Recevoir un code' }));
    expect(await screen.findByText('Mot de passe incorrect.')).toBeInTheDocument();
  });
});
