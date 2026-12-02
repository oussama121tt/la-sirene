import {
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';
import { ChatComposer } from './ChatComposer';

afterEach(() => {
  cleanup();
  // @ts-expect-error jsdom n'implémente pas matchMedia par défaut.
  delete window.matchMedia;
});

describe('ChatComposer', () => {
  it('envoie avec Entrée et vide le champ', () => {
    const onSend = vi.fn();
    render(
      <ChatComposer
        onSend={onSend}
        onStop={() => undefined}
        busy={false}
      />,
    );

    const input = screen.getByLabelText('Votre message');
    fireEvent.change(input, { target: { value: '  Bonjour  ' } });
    fireEvent.keyDown(input, { key: 'Enter' });

    expect(onSend).toHaveBeenCalledWith('Bonjour');
    expect(input).toHaveValue('');
  });

  it('laisse Maj+Entrée aller à la ligne', () => {
    const onSend = vi.fn();
    render(
      <ChatComposer
        onSend={onSend}
        onStop={() => undefined}
        busy={false}
      />,
    );

    const input = screen.getByLabelText('Votre message');
    fireEvent.change(input, { target: { value: 'Bonjour' } });
    fireEvent.keyDown(input, { key: 'Enter', shiftKey: true });

    expect(onSend).not.toHaveBeenCalled();
  });

  it('refuse un texte vide ou seulement des espaces', () => {
    const onSend = vi.fn();
    render(
      <ChatComposer
        onSend={onSend}
        onStop={() => undefined}
        busy={false}
      />,
    );

    expect(screen.getByRole('button', { name: 'Envoyer' })).toBeDisabled();

    const input = screen.getByLabelText('Votre message');
    fireEvent.change(input, { target: { value: '   ' } });
    fireEvent.keyDown(input, { key: 'Enter' });

    expect(onSend).not.toHaveBeenCalled();
  });

  it('sur téléphone, Entrée écrit et le bouton envoie', () => {
    window.matchMedia = vi.fn().mockReturnValue({
      matches: true,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    });
    const onSend = vi.fn();
    render(
      <ChatComposer
        onSend={onSend}
        onStop={() => undefined}
        busy={false}
      />,
    );

    const input = screen.getByLabelText('Votre message');
    fireEvent.change(input, { target: { value: 'Bonjour' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onSend).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Envoyer' }));
    expect(onSend).toHaveBeenCalledWith('Bonjour');
  });

  it('devient Arrêter pendant une réponse', () => {
    const onStop = vi.fn();
    render(
      <ChatComposer
        onSend={() => undefined}
        onStop={onStop}
        busy
      />,
    );

    expect(screen.queryByRole('button', { name: 'Envoyer' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Arrêter' }));
    expect(onStop).toHaveBeenCalledTimes(1);
  });

  it('affiche le compteur à partir de 400 caractères', () => {
    render(
      <ChatComposer
        onSend={() => undefined}
        onStop={() => undefined}
        busy={false}
        maxLength={500}
      />,
    );

    const input = screen.getByLabelText('Votre message');
    expect(screen.queryByText('400 / 500')).toBeNull();

    fireEvent.change(input, { target: { value: 'a'.repeat(400) } });
    expect(screen.getByText('400 / 500')).toBeInTheDocument();
    expect(input).toHaveAttribute('maxLength', '500');
  });
});
