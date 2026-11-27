import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { PasswordInput } from './password-input';

describe('PasswordInput', () => {
  afterEach(cleanup);

  function setup(autoComplete = 'current-password') {
    render(
      <PasswordInput
        id="mdp"
        label="Mot de passe"
        autoComplete={autoComplete}
      />,
    );
    return {
      field: screen.getByLabelText('Mot de passe'),
      button: screen.getByRole('button'),
    };
  }

  it('un clic sur l’icône affiche, un second clic masque', () => {
    const { field, button } = setup();
    expect(field).toHaveAttribute('type', 'password');
    expect(button).toHaveAccessibleName('Afficher le mot de passe');
    expect(button).toHaveAttribute('aria-pressed', 'false');
    expect(button.querySelector('[data-icon="eye"]')).toHaveClass(
      'opacity-100',
    );

    fireEvent.click(button);
    expect(field).toHaveAttribute('type', 'text');
    // Le libellé ne change pas : seul aria-pressed change.
    expect(button).toHaveAccessibleName('Afficher le mot de passe');
    expect(button).toHaveAttribute('aria-pressed', 'true');
    expect(button.querySelector('[data-icon="eye-off"]')).toHaveClass(
      'opacity-100',
    );

    fireEvent.click(button);
    expect(field).toHaveAttribute('type', 'password');
    expect(button).toHaveAttribute('aria-pressed', 'false');
  });

  it.each(['current-password', 'new-password'])(
    'garde autocomplete="%s" dans les deux états',
    (autoComplete) => {
      const { field, button } = setup(autoComplete);
      expect(field).toHaveAttribute('autocomplete', autoComplete);
      fireEvent.click(button);
      expect(field).toHaveAttribute('autocomplete', autoComplete);
    },
  );

  it('a une zone de 44 px, hors envoi du formulaire, texte dégagé', () => {
    const { field, button } = setup();
    expect(button).toHaveClass('size-11');
    expect(button).toHaveAttribute('type', 'button');
    expect(field).toHaveClass('pr-12');
  });
});
