import {
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';
import { SHOP_PHONE } from '../../lib/shop';
import { ChatPanel } from './ChatPanel';

beforeEach(() => {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.open = false;
    this.dispatchEvent(new Event('close'));
  };
});

afterEach(cleanup);

describe('ChatPanel', () => {
  it('affiche le titre, la mention et le lien téléphone', () => {
    render(
      <ChatPanel open onClose={() => undefined}>
        <p>Contenu</p>
      </ChatPanel>,
    );

    expect(
      screen.getByRole('heading', { name: 'Votre conseiller La Sirène' }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Assistant automatique/)).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: /appelez-nous/ }),
    ).toHaveAttribute('href', `tel:${SHOP_PHONE}`);
    expect(screen.getByText('Contenu')).toBeInTheDocument();
  });

  it('place le focus dans la saisie et le rend à la fermeture', () => {
    const opener = document.createElement('button');
    document.body.append(opener);
    opener.focus();

    const { rerender } = render(
      <ChatPanel open onClose={() => undefined}>
        <input data-chat-input aria-label="Saisie" />
      </ChatPanel>,
    );
    const input = screen.getByLabelText('Saisie');
    expect(input).toHaveFocus();

    rerender(
      <ChatPanel open={false} onClose={() => undefined}>
        <input data-chat-input aria-label="Saisie" />
      </ChatPanel>,
    );
    expect(opener).toHaveFocus();
    opener.remove();
  });

  it('ferme avec le bouton', () => {
    const onClose = vi.fn();
    render(
      <ChatPanel open onClose={onClose}>
        <p>Contenu</p>
      </ChatPanel>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Fermer' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
