import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { RegisterForm } from './RegisterForm';

afterEach(cleanup);

function fill() {
  fireEvent.change(screen.getByLabelText('Nom et prénom'), {
    target: { value: 'Amira Ben Salah' },
  });
  fireEvent.change(screen.getByLabelText('E-mail'), {
    target: { value: 'amira@example.tn' },
  });
  fireEvent.change(screen.getByLabelText('Mot de passe'), {
    target: { value: 'MotDePasse1' },
  });
  fireEvent.change(screen.getByLabelText('Confirmer le mot de passe'), {
    target: { value: 'MotDePasse1' },
  });
}

describe('RegisterForm', () => {
  it('refuse un nom trop court', () => {
    const onSubmit = vi.fn();
    render(<RegisterForm onSubmit={onSubmit} />);
    fill();
    fireEvent.change(screen.getByLabelText('Nom et prénom'), { target: { value: 'A' } });
    fireEvent.click(screen.getByRole('button', { name: 'Créer mon compte' }));
    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByText('Indiquez votre nom et prénom.')).toBeInTheDocument();
  });

  it('refuse des mots de passe différents', () => {
    const onSubmit = vi.fn();
    render(<RegisterForm onSubmit={onSubmit} />);
    fill();
    fireEvent.change(screen.getByLabelText('Confirmer le mot de passe'), {
      target: { value: 'Autre1234' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Créer mon compte' }));
    expect(onSubmit).not.toHaveBeenCalled();
    expect(
      screen.getByText('Les deux mots de passe ne correspondent pas.'),
    ).toBeInTheDocument();
  });

  it('refuse un téléphone invalide quand il est renseigné', () => {
    const onSubmit = vi.fn();
    render(<RegisterForm onSubmit={onSubmit} />);
    fill();
    fireEvent.change(screen.getByLabelText('Téléphone (facultatif)'), {
      target: { value: '123' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Créer mon compte' }));
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('envoie les valeurs nettoyées, téléphone facultatif omis', async () => {
    const onSubmit = vi.fn(async () => ({ ok: true as const }));
    render(<RegisterForm onSubmit={onSubmit} />);
    fill();
    fireEvent.click(screen.getByRole('button', { name: 'Créer mon compte' }));
    await vi.waitFor(() => expect(onSubmit).toHaveBeenCalled());
    expect(onSubmit).toHaveBeenCalledWith({
      fullName: 'Amira Ben Salah',
      email: 'amira@example.tn',
      phone: null,
      password: 'MotDePasse1',
      confirmPassword: 'MotDePasse1',
    },
    { website: '', filledIn: expect.any(Number) });
  });

  it('préremplit l’e-mail quand il vient de la commande', () => {
    render(<RegisterForm onSubmit={vi.fn()} initialEmail="amira@example.tn" />);
    expect(screen.getByLabelText('E-mail')).toHaveValue('amira@example.tn');
  });

  it('affiche l’erreur du serveur', async () => {
    const onSubmit = vi.fn(async () => ({ ok: false as const, message: 'Cet e-mail est déjà utilisé.' }));
    render(<RegisterForm onSubmit={onSubmit} />);
    fill();
    fireEvent.click(screen.getByRole('button', { name: 'Créer mon compte' }));
    expect(await screen.findByText('Cet e-mail est déjà utilisé.')).toBeInTheDocument();
  });
});
