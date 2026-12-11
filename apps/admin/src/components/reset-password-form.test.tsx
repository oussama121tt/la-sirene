import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { ResetPasswordForm } from './reset-password-form';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn() }),
}));

describe('ResetPasswordForm', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock);
    fetchMock.mockReset();
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('refuse deux saisies différentes, sans rien envoyer', () => {
    render(<ResetPasswordForm token="abc" />);
    fireEvent.change(screen.getByLabelText('Nouveau mot de passe'), {
      target: { value: 'Nouveau2026' },
    });
    fireEvent.change(screen.getByLabelText('Confirmer le mot de passe'), {
      target: { value: 'Nouveau2027' },
    });
    fireEvent.click(
      screen.getByRole('button', { name: 'Changer le mot de passe' }),
    );
    expect(screen.getByRole('alert').textContent).toContain(
      'Les deux mots de passe ne correspondent pas.',
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('envoie le jeton et le mot de passe, puis annonce le succès', async () => {
    fetchMock
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ csrfToken: 'jeton' }), { status: 200 }),
      )
      .mockResolvedValueOnce(new Response(null, { status: 204 }));
    render(<ResetPasswordForm token="abc" />);
    fireEvent.change(screen.getByLabelText('Nouveau mot de passe'), {
      target: { value: 'Nouveau2026' },
    });
    fireEvent.change(screen.getByLabelText('Confirmer le mot de passe'), {
      target: { value: 'Nouveau2026' },
    });
    fireEvent.click(
      screen.getByRole('button', { name: 'Changer le mot de passe' }),
    );

    await screen.findByText('Mot de passe changé. Vous pouvez vous connecter.');
    const body = JSON.parse(fetchMock.mock.calls.at(-1)![1].body as string);
    expect(body).toEqual({
      token: 'abc',
      password: 'Nouveau2026',
      confirmPassword: 'Nouveau2026',
    });
  });

  it('affiche l’erreur d’un lien invalide ou expiré', async () => {
    // Le jeton CSRF reste en mémoire depuis le test précédent (voir lib/api.ts) :
    // une seule requête est attendue ici.
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ message: 'Lien invalide ou expiré.' }), {
        status: 400,
      }),
    );
    render(<ResetPasswordForm token="abc" />);
    fireEvent.change(screen.getByLabelText('Nouveau mot de passe'), {
      target: { value: 'Nouveau2026' },
    });
    fireEvent.change(screen.getByLabelText('Confirmer le mot de passe'), {
      target: { value: 'Nouveau2026' },
    });
    fireEvent.click(
      screen.getByRole('button', { name: 'Changer le mot de passe' }),
    );

    await screen.findByText('Lien invalide ou expiré.');
  });
});
