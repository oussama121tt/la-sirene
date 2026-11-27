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
});
