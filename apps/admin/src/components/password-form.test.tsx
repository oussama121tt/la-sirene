import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { PasswordForm } from './password-form';

const type = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

// Le texte lu par un lecteur d'écran, règle et état compris.
const rules = () =>
  screen.getAllByRole('listitem').map((item) => item.textContent?.slice(1));

describe('PasswordForm', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock);
    fetchMock.mockReset();
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it.each([
    ['abcdefgh', [true, false, false]],
    ['Abcdefgh', [true, true, false]],
    ['Abc1', [false, true, true]],
    ['Sirene2026', [true, true, true]],
  ])('« %s » : affiche les règles non respectées', (password, expected) => {
    render(<PasswordForm />);
    type('Nouveau mot de passe', password);

    expect(rules()).toEqual(
      [
        'Au moins 8 caractères',
        'Au moins une lettre majuscule',
        'Au moins un chiffre',
      ].map(
        (label, i) =>
          `${label} : ${expected[i] ? 'respectée' : 'non respectée'}`,
      ),
    );
  });

  it('n’envoie rien tant qu’une règle manque', () => {
    render(<PasswordForm />);
    type('Mot de passe actuel', 'Ancien2026');
    type('Nouveau mot de passe', 'abcdefgh');
    fireEvent.click(
      screen.getByRole('button', { name: 'Changer le mot de passe' }),
    );

    expect(screen.getByRole('alert').textContent).toContain(
      'ne respecte pas toutes les règles',
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  const submit = () =>
    fireEvent.click(
      screen.getByRole('button', { name: 'Changer le mot de passe' }),
    );

  it('refuse deux saisies différentes, sans rien envoyer', () => {
    render(<PasswordForm />);
    type('Mot de passe actuel', 'Ancien2026');
    type('Nouveau mot de passe', 'Nouveau2026');
    type('Confirmer le nouveau mot de passe', 'Nouveau2027');
    submit();
    expect(screen.getByRole('alert').textContent).toContain(
      'Les deux mots de passe ne correspondent pas.',
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('refuse un mot de passe identique à l’actuel', () => {
    render(<PasswordForm />);
    type('Mot de passe actuel', 'Sirene2026');
    type('Nouveau mot de passe', 'Sirene2026');
    type('Confirmer le nouveau mot de passe', 'Sirene2026');
    submit();
    expect(screen.getByRole('alert').textContent).toContain(
      'doit être différent de l’actuel',
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('demande un code, puis confirme avec les trois champs et le code', async () => {
    fetchMock
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ csrfToken: 'jeton' }), { status: 200 }),
      )
      .mockResolvedValueOnce(new Response(null, { status: 204 })) // /password/code
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ csrfToken: 'jeton' }), { status: 200 }),
      )
      .mockResolvedValueOnce(new Response(null, { status: 204 })); // /password
    render(<PasswordForm />);
    type('Mot de passe actuel', 'Ancien2026');
    type('Nouveau mot de passe', 'Nouveau2026');
    type('Confirmer le nouveau mot de passe', 'Nouveau2026');
    submit();

    await screen.findByText(/code de confirmation a été envoyé/);
    const codeUrl = fetchMock.mock.calls.at(-1)![0] as string;
    expect(codeUrl).toContain('/password/code');

    type('Code reçu par e-mail', '123456');
    fireEvent.click(screen.getByRole('button', { name: 'Confirmer' }));

    await screen.findByText(
      'Mot de passe modifié. Vos autres appareils ont été déconnectés.',
    );
    const body = JSON.parse(fetchMock.mock.calls.at(-1)![1].body as string);
    expect(body).toEqual({
      currentPassword: 'Ancien2026',
      newPassword: 'Nouveau2026',
      confirmPassword: 'Nouveau2026',
      code: '123456',
    });
  });
});
