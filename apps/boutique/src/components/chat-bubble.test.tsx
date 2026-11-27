import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { ChatBubble } from './chat-bubble';

// jsdom ne sait pas ouvrir un <dialog> : on reproduit l'essentiel.
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function () {
    if (this.hasAttribute('open')) {
      this.removeAttribute('open');
      this.dispatchEvent(new Event('close'));
    }
  };
});

describe('ChatBubble', () => {
  afterEach(cleanup);

  function open() {
    render(<ChatBubble />);
    fireEvent.click(screen.getByRole('button', { name: 'Ouvrir le chat' }));
    return screen.getByRole('dialog', {
      name: 'Notre conseiller arrive bientôt',
    });
  }

  it('s’ouvre, puis se ferme avec Échap', async () => {
    const panel = open();
    expect(panel).toHaveProperty('open', true);

    fireEvent.keyDown(panel, { key: 'Escape' });

    expect(panel).toHaveProperty('open', false);
    await waitFor(() => expect(window.history.state?.chat).toBeFalsy());
  });

  it('se ferme avec le bouton « Fermer »', async () => {
    const panel = open();
    fireEvent.click(screen.getByRole('button', { name: 'Fermer' }));
    expect(panel).toHaveProperty('open', false);
    await waitFor(() => expect(window.history.state?.chat).toBeFalsy());
  });

  it('se ferme avec le retour du navigateur', async () => {
    const panel = open();
    window.history.back();
    await waitFor(() => expect(panel).toHaveProperty('open', false));
  });
});
