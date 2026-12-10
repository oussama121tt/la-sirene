import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { LoginForm } from './LoginForm';

afterEach(cleanup);

describe('LoginForm', () => {
  it('envoie l’e-mail et le mot de passe', async () => {
    const onSubmit = vi.fn(async () => ({ ok: true as const }));
    render(<LoginForm onSubmit={onSubmit} />);
    fireEvent.change(screen.getByLabelText('E-mail'), {
      target: { value: 'amira@example.tn' },
    });
    fireEvent.change(screen.getByLabelText('Mot de passe'), {
      target: { value: 'MotDePasse1' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Se connecter' }));
    await vi.waitFor(() => expect(onSubmit).toHaveBeenCalled());
    expect(onSubmit).toHaveBeenCalledWith({
      email: 'amira@example.tn',
      password: 'MotDePasse1',
    });
  });

  it('affiche le message unique du serveur', async () => {
    const onSubmit = vi.fn(async () => ({
      ok: false as const,
      message: 'E-mail ou mot de passe incorrect',
    }));
    render(<LoginForm onSubmit={onSubmit} />);
    fireEvent.click(screen.getByRole('button', { name: 'Se connecter' }));
    expect(
      await screen.findByText('E-mail ou mot de passe incorrect'),
    ).toBeInTheDocument();
  });

  it('propose le lien mot de passe oublié', () => {
    render(<LoginForm onSubmit={vi.fn()} />);
    expect(
      screen.getByRole('link', { name: 'Mot de passe oublié ?' }),
    ).toHaveAttribute('href', '/mot-de-passe-oublie');
  });
});
