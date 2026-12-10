import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { DeleteAccountForm } from './DeleteAccountForm';

afterEach(cleanup);

describe('DeleteAccountForm', () => {
  it('demande confirmation avant de supprimer', () => {
    render(<DeleteAccountForm onSubmit={vi.fn()} />);
    expect(screen.queryByLabelText(/mot de passe/i)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Supprimer mon compte' }));
    expect(
      screen.getByLabelText('Confirmez avec votre mot de passe'),
    ).toBeInTheDocument();
  });

  it('annule sans appeler le serveur', () => {
    const onSubmit = vi.fn();
    render(<DeleteAccountForm onSubmit={onSubmit} />);
    fireEvent.click(screen.getByRole('button', { name: 'Supprimer mon compte' }));
    fireEvent.click(screen.getByRole('button', { name: 'Annuler' }));
    expect(screen.queryByLabelText('Confirmez avec votre mot de passe')).toBeNull();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('envoie le mot de passe à la confirmation', async () => {
    const onSubmit = vi.fn(async () => ({ ok: true as const }));
    render(<DeleteAccountForm onSubmit={onSubmit} />);
    fireEvent.click(screen.getByRole('button', { name: 'Supprimer mon compte' }));
    fireEvent.change(screen.getByLabelText('Confirmez avec votre mot de passe'), {
      target: { value: 'MotDePasse1' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Confirmer la suppression' }));
    await vi.waitFor(() => expect(onSubmit).toHaveBeenCalledWith('MotDePasse1'));
  });
});
