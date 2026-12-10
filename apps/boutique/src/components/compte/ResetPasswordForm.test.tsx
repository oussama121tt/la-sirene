import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { ResetPasswordForm } from './ResetPasswordForm';

afterEach(cleanup);

describe('ResetPasswordForm', () => {
  it('refuse des mots de passe différents', () => {
    const onSubmit = vi.fn();
    render(<ResetPasswordForm onSubmit={onSubmit} />);
    fireEvent.change(screen.getByLabelText('Nouveau mot de passe'), {
      target: { value: 'MotDePasse1' },
    });
    fireEvent.change(screen.getByLabelText('Confirmer le mot de passe'), {
      target: { value: 'Autre1234' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Changer le mot de passe' }));
    expect(onSubmit).not.toHaveBeenCalled();
    expect(
      screen.getByText('Les deux mots de passe ne correspondent pas.'),
    ).toBeInTheDocument();
  });

  it('envoie le nouveau mot de passe', async () => {
    const onSubmit = vi.fn(async () => ({ ok: true as const }));
    render(<ResetPasswordForm onSubmit={onSubmit} />);
    fireEvent.change(screen.getByLabelText('Nouveau mot de passe'), {
      target: { value: 'MotDePasse1' },
    });
    fireEvent.change(screen.getByLabelText('Confirmer le mot de passe'), {
      target: { value: 'MotDePasse1' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Changer le mot de passe' }));
    await vi.waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith('MotDePasse1', 'MotDePasse1'),
    );
  });
});
