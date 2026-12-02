'use client';

import { useState } from 'react';

import { ChatComposer } from '../../components/chat/ChatComposer';
import { ChatErrorBanner } from '../../components/chat/ChatErrorBanner';
import { ChatPanel } from '../../components/chat/ChatPanel';
import { CallbackRequestForm } from '../../components/chat/CallbackRequestForm';
import type { CallbackResult, CallbackValues } from '../../components/chat/CallbackRequestForm';
import { QuickReplies } from '../../components/chat/QuickReplies';
import { MessageList } from '../../components/chat/MessageList';
import { TypingIndicator } from '../../components/chat/TypingIndicator';
import type { ChatMessage } from '../../components/chat/types';
import type { ProductCardData } from '../../components/catalogue/types';

function wait(ms: number) {
  return new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });
}

function demoImage(
  label: string,
  background: string,
  foreground: string,
): ProductCardData['image'] {
  const svg = (size: number) =>
    `data:image/svg+xml,${encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 400 400"><rect width="400" height="400" fill="${background}"/><circle cx="200" cy="200" r="130" fill="${foreground}"/><text x="200" y="212" font-family="sans-serif" font-size="30" text-anchor="middle" fill="white">${label}</text></svg>`,
    )}`;

  return {
    urls: { '400': svg(400), '800': svg(800), '1600': svg(1600) },
    alt: `Visuel d’exemple : ${label}`,
    width: 800,
    height: 800,
  };
}

const PRODUCTS: ProductCardData[] = [
  {
    href: '/produit/canne-horizon',
    name: 'Canne surfcasting Horizon 4,20 m',
    brand: 'Démo Horizon',
    image: demoImage('Canne', 'navy', 'teal'),
    price: '189.900',
    compareAtPrice: '219.000',
    stockStatus: 'IN_STOCK',
  },
  {
    href: '/produit/moulinet-mer-6000',
    name: 'Moulinet mer Démo 6000',
    brand: 'Démo Horizon',
    image: demoImage('Moulinet', 'teal', 'cadetblue'),
    price: '249.900',
    stockStatus: 'LOW_STOCK',
  },
];

const SUGGESTIONS = [
  'Quelle canne pour le surfcasting ?',
  'Quelles turluttes pour le calamar ?',
  'Où en est ma commande ?',
  'Être rappelé',
];

const WELCOME: ChatMessage = {
  id: 'welcome',
  role: 'assistant',
  text: 'Bonjour ! Je peux vous aider à choisir un matériel de pêche, retrouver une commande ou planifier un rappel. Que souhaitez-vous faire ?',
  createdAt: '2026-12-02T09:00:00Z',
  status: 'done',
};

interface ChatReply {
  text: string;
  products?: ProductCardData[];
  order?: ChatMessage['order'];
  fail?: boolean;
}

function buildReply(raw: string): ChatReply {
  const text = raw.toLowerCase();

  if (text.includes('commande') || text.includes('suivi')) {
    return {
      text: 'Je consulte votre compte. Votre commande est en préparation : on vous prévient dès qu’elle est expédiée.',
      order: {
        number: 'LS-2026-0042',
        status: 'PREPARING',
        updatedAt: new Date().toISOString(),
      },
    };
  }

  if (
    text.includes('canne') ||
    text.includes('turlutte') ||
    text.includes('produit') ||
    text.includes('acheter') ||
    text.includes('surfcasting') ||
    text.includes('calamar')
  ) {
    return {
      text: 'Bien sûr. Voici une sélection qui correspond à votre pratique.\n\n- Canne surfcasting Horizon\n- Moulinet mer 6000\n\n[Voir la fiche](/produit/canne-horizon) ou [appeler la boutique](tel:+21600000000). Ne cliquez jamais sur [ce lien suspect](javascript:alert(1)).',
      products: [PRODUCTS[0], PRODUCTS[1]],
    };
  }

  if (text.includes('rappel')) {
    return { text: 'Je note votre demande de rappel : la boutique vous recontactera.' };
  }

  return { text: 'Merci pour votre message : notre conseiller vous répond dans les meilleurs délais.' };
}

/** Démo du conseiller : conversation simulée, saisie et panneau de chat. */
export function ChatDemo() {
  const [messages, setMessages] = useState<ChatMessage[]>([WELCOME]);
  const [typing, setTyping] = useState(false);
  const [busy, setBusy] = useState(false);
  const [started, setStarted] = useState(false);
  const [callbackOpen, setCallbackOpen] = useState(false);
  const [errorId, setErrorId] = useState<string | null>(null);
  const [open, setOpen] = useState(true);

  async function streamReply(assistantId: string, text: string) {
    const chunks = text.match(/\S+\s*/g) ?? [text];
    let accumulated = '';
    for (const chunk of chunks) {
      accumulated += chunk;
      setMessages((current) =>
        current.map((message) =>
          message.id === assistantId
            ? { ...message, text: accumulated, status: 'streaming' }
            : message,
        ),
      );
      await wait(40);
    }
    setMessages((current) =>
      current.map((message) =>
        message.id === assistantId
          ? { ...message, text: accumulated, status: 'done' }
          : message,
      ),
    );
  }

  async function send(raw: string) {
    if (busy) {
      return;
    }

    const userMessage: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: raw,
      createdAt: new Date().toISOString(),
      status: 'done',
    };
    setMessages((current) => [...current, userMessage]);
    setStarted(true);
    setBusy(true);
    setTyping(true);

    await wait(700 + Math.random() * 500);
    setTyping(false);

    const reply = buildReply(raw);
    const assistantId = `a-${Date.now()}`;
    const assistant: ChatMessage = {
      id: assistantId,
      role: 'assistant',
      text: '',
      createdAt: new Date().toISOString(),
      status: reply.fail ? 'error' : 'streaming',
    };

    setMessages((current) => [...current, assistant]);

    if (reply.fail) {
      setErrorId(assistantId);
      return;
    }

    await streamReply(assistantId, reply.text);
    setMessages((current) =>
      current.map((message) =>
        message.id === assistantId && reply.order
          ? { ...message, order: reply.order }
          : message,
      ),
    );
  }

  function onRetry(id: string) {
    const target = messages.find((message) => message.id === id);
    if (!target || target.status !== 'error') {
      return;
    }
    setErrorId(null);
    setMessages((current) =>
      current.map((message) =>
        message.id === id
          ? { ...message, status: 'streaming', text: '', order: null }
          : message,
      ),
    );
    void streamReply(id, 'Je relis votre demande : notre conseiller vous répond juste après.');
  }

  async function onFeedback(id: string, value: 'up' | 'down') {
    setMessages((current) =>
      current.map((message) =>
        message.id === id ? { ...message, feedback: value } : message,
      ),
    );
  }

  async function onCallbackSubmit(_values: CallbackValues): Promise<CallbackResult> {
    await wait(700);
    return { ok: true };
  }

  const errorMessage = messages.find((message) => message.id === errorId);

  return (
    <ChatPanel open={open} onClose={() => setOpen(false)}>
      <div className="flex min-h-0 flex-1 flex-col">
        <div className="min-h-0 flex-1">
          <MessageList messages={messages} onRetry={onRetry} onFeedback={onFeedback} />
        </div>

        {typing && (
          <div className="px-3 pt-2">
            <TypingIndicator />
          </div>
        )}

        {errorMessage?.status === 'error' && (
          <div className="px-3 pt-2">
            <ChatErrorBanner onRetry={() => onRetry(errorMessage.id)} />
          </div>
        )}

        {started ? (
          <ChatComposer onSend={send} onStop={() => setBusy(false)} busy={busy} />
        ) : (
          <div className="px-3 pt-2 pb-2">
            <QuickReplies
              suggestions={SUGGESTIONS}
              onPick={(text) => {
                if (text.includes('rappel')) {
                  setCallbackOpen(true);
                }
                void send(text);
              }}
            />
          </div>
        )}

        {callbackOpen ? (
          <div className="max-h-96 overflow-y-auto border-t border-line bg-white px-3 py-3">
            <CallbackRequestForm onSubmit={onCallbackSubmit} />
          </div>
        ) : null}
      </div>
    </ChatPanel>
  );
}
