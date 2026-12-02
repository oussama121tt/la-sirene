import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MessageBubble } from './MessageBubble';
import type { ChatMessage } from './types';

afterEach(cleanup);

function message(overrides: Partial<ChatMessage> = {}): ChatMessage {
  return {
    id: 'm1',
    role: 'assistant',
    text: 'Voici **fort** et [la fiche](/produit/x).',
    createdAt: '2026-12-02T09:30:00Z',
    status: 'done',
    ...overrides,
  };
}

describe('MessageBubble', () => {
  it('met en forme le gras et les liens internes', () => {
    render(
      <MessageBubble
        message={message()}
        onRetry={() => undefined}
        onFeedback={() => undefined}
      />,
    );

    expect(screen.getByText('fort').tagName).toBe('STRONG');
    expect(screen.getByRole('link', { name: 'la fiche' })).toHaveAttribute(
      'href',
      '/produit/x',
    );
    expect(screen.getByText('10:30')).toBeInTheDocument();
  });

  it('affiche le HTML comme du texte', () => {
    render(
      <MessageBubble
        message={message({ text: '<script>alert("x")</script>' })}
        onRetry={() => undefined}
        onFeedback={() => undefined}
      />,
    );

    expect(
      screen.getByText('<script>alert("x")</script>'),
    ).toBeInTheDocument();
    expect(document.querySelector('script')).toBeNull();
  });

  it('place le message du client à droite, en navy', () => {
    render(
      <MessageBubble
        message={message({ role: 'user', text: 'Bonjour' })}
        onRetry={() => undefined}
        onFeedback={() => undefined}
      />,
    );

    const bubble = screen.getByLabelText('Votre message');
    expect(bubble).toHaveClass('bg-brand-navy', 'text-white');
    expect(bubble.parentElement).toHaveClass('justify-end');
  });

  it('affiche un curseur pendant la rédaction, sans retour', () => {
    render(
      <MessageBubble
        message={message({ status: 'streaming', text: 'Je cherche' })}
        onRetry={() => undefined}
        onFeedback={() => undefined}
      />,
    );

    expect(screen.getByTestId('chat-cursor')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Utile' })).toBeNull();
  });

  it('propose de réessayer après une erreur', () => {
    const onRetry = vi.fn();
    render(
      <MessageBubble
        message={message({ status: 'error', text: '' })}
        onRetry={onRetry}
        onFeedback={() => undefined}
      />,
    );

    expect(
      screen.getByText('La réponse n’a pas pu arriver.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Utile' })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Réessayer' }));
    expect(onRetry).toHaveBeenCalledWith('m1');
  });

  it('affiche les produits et la commande joints', () => {
    render(
      <MessageBubble
        message={message({
          products: [
            {
              href: '/produit/canne',
              name: 'Canne Horizon',
              price: '189.900',
              stockStatus: 'IN_STOCK',
            },
          ],
          order: {
            number: 'LS-1',
            status: 'PREPARING',
            updatedAt: '2026-12-01T09:00:00Z',
          },
        })}
        onRetry={() => undefined}
        onFeedback={() => undefined}
      />,
    );

    expect(screen.getByText('Canne Horizon')).toBeInTheDocument();
    expect(screen.getByText('Commande n° LS-1')).toBeInTheDocument();
  });

  it('remonte le retour sur une réponse terminée', () => {
    const onFeedback = vi.fn();
    render(
      <MessageBubble
        message={message({ feedback: 'up' })}
        onRetry={() => undefined}
        onFeedback={onFeedback}
      />,
    );

    expect(screen.getByRole('button', { name: 'Utile' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Pas utile' }));
    expect(onFeedback).toHaveBeenCalledWith('m1', 'down');
  });
});
