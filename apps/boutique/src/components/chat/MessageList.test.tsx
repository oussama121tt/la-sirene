import {
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';
import { MessageList } from './MessageList';
import type { ChatMessage } from './types';

afterEach(cleanup);

const MESSAGES: ChatMessage[] = [
  {
    id: 'u1',
    role: 'user',
    text: 'Quelle canne ?',
    createdAt: '2026-12-02T09:30:00Z',
  },
  {
    id: 'a1',
    role: 'assistant',
    text: 'Une canne de 4,20 m.',
    createdAt: '2026-12-02T09:31:00Z',
    status: 'done',
  },
];

function setScroll(
  node: HTMLElement,
  values: { scrollHeight: number; clientHeight: number },
) {
  Object.defineProperty(node, 'scrollHeight', {
    value: values.scrollHeight,
    configurable: true,
  });
  Object.defineProperty(node, 'clientHeight', {
    value: values.clientHeight,
    configurable: true,
  });
}

describe('MessageList', () => {
  it('affiche les messages et annonce seulement la fin de réponse', () => {
    render(
      <MessageList
        messages={MESSAGES}
        onRetry={() => undefined}
        onFeedback={() => undefined}
      />,
    );

    expect(screen.getByText('Quelle canne ?')).toBeInTheDocument();
    expect(screen.getAllByText('Une canne de 4,20 m.')).toHaveLength(2);
    expect(
      screen.getByText('Une canne de 4,20 m.', { selector: '.sr-only' }),
    ).toBeInTheDocument();
  });

  it('signale les nouveaux messages quand le client est remonté', () => {
    const { rerender } = render(
      <MessageList
        messages={MESSAGES}
        onRetry={() => undefined}
        onFeedback={() => undefined}
      />,
    );
    const list = screen.getByTestId('message-list');
    setScroll(list, { scrollHeight: 1000, clientHeight: 400 });
    list.scrollTop = 0;

    fireEvent.scroll(list);
    rerender(
      <MessageList
        messages={[
          ...MESSAGES,
          {
            id: 'a2',
            role: 'assistant',
            text: 'Autre réponse.',
            createdAt: '2026-12-02T09:32:00Z',
            status: 'done',
          },
        ]}
        onRetry={() => undefined}
        onFeedback={() => undefined}
      />,
    );

    const button = screen.getByRole('button', {
      name: 'Nouveaux messages ↓',
    });
    fireEvent.click(button);

    expect(list.scrollTop).toBe(1000);
    expect(
      screen.queryByRole('button', { name: 'Nouveaux messages ↓' }),
    ).toBeNull();
  });
});
