import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { ChangePasswordForm } from './ChangePasswordForm';

afterEach(cleanup);

describe('ChangePasswordForm', () => {
  it('envoie l’actuel et le nouveau mot de passe', async () => {
    const onSubmit = vi.fn(async () => ({ ok: true as const }));
    render(<ChangePasswordForm onSubmit={onSubmit} />);
    fireEvent.change(screen.getByLabelText('Mot de passe actuel'), {
      target: { value: 'Ancien1234' },
    });
    fireEvent.change(screen.getByLabelText('Nouveau mot de passe'), {
      target: { value: 'Nouveau1234' },
    });
    fireEvent.change(screen.getByLabelText('Confirmer le mot de passe'), {
      target: { value: 'Nouveau1234' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Changer le mot de passe' }));
    await vi.waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith('Ancien1234', 'Nouveau1234', 'Nouveau1234'),
    );
    expect(await screen.findByText('Mot de passe changé')).toBeInTheDocument();
  });

  it('affiche l’erreur du serveur (mot de passe actuel incorrect)', async () => {
    const onSubmit = vi.fn(async () => ({ ok: false as const, message: 'Mot de passe actuel incorrect.' }));
    render(<ChangePasswordForm onSubmit={onSubmit} />);
    fireEvent.change(screen.getByLabelText('Nouveau mot de passe'), {
      target: { value: 'Nouveau1234' },
    });
    fireEvent.change(screen.getByLabelText('Confirmer le mot de passe'), {
      target: { value: 'Nouveau1234' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Changer le mot de passe' }));
    expect(await screen.findByText('Mot de passe actuel incorrect.')).toBeInTheDocument();
  });
});
