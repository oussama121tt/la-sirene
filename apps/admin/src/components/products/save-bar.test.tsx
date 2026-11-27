import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { SaveBar } from './save-bar';

describe('SaveBar', () => {
  afterEach(cleanup);

  const onSave = vi.fn();
  const button = () =>
    screen.getByRole<HTMLButtonElement>('button', { name: 'Enregistrer' });
  const state = () => screen.getByRole('status').textContent;

  beforeEach(() => onSave.mockClear());

  it('propose d’enregistrer quand il y a des modifications', () => {
    render(<SaveBar dirty saving={false} onSave={onSave} />);

    expect(state()).toBe('Modifications non enregistrées');
    fireEvent.click(button());
    expect(onSave).toHaveBeenCalledOnce();
  });

  it('indique l’enregistrement en cours et bloque un second envoi', () => {
    render(<SaveBar dirty saving onSave={onSave} />);

    expect(state()).toBe('Enregistrement…');
    fireEvent.click(button());
    expect(onSave).not.toHaveBeenCalled();
    expect(button().getAttribute('aria-busy')).toBe('true');
  });

  it('indique « Enregistré » sans rien à envoyer', () => {
    render(<SaveBar dirty={false} saving={false} onSave={onSave} />);

    expect(state()).toBe('Enregistré');
    expect(button().disabled).toBe(true);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('annonce une erreur aux lecteurs d’écran', () => {
    render(
      <SaveBar
        dirty
        saving={false}
        error="Ce SKU est déjà utilisé."
        onSave={onSave}
      />,
    );

    expect(screen.getByRole('alert').textContent).toBe(
      'Ce SKU est déjà utilisé.',
    );
  });
});
