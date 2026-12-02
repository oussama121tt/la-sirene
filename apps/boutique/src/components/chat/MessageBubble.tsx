import { cn } from '@la-sirene/ui/cn';
import Link from 'next/link';
import { formatChatTime, parseChatText, type ChatSegment } from '../../lib/chat/format';
import { ChatOrderCard } from './ChatOrderCard';
import { ChatProductCards } from './ChatProductCards';
import { FeedbackButtons } from './FeedbackButtons';
import type { ChatMessage } from './types';

export interface MessageBubbleProps {
  message: ChatMessage;
  onRetry: (id: string) => void;
  onFeedback: (id: string, value: 'up' | 'down') => void;
  className?: string;
}

function Segment({ segment }: { segment: ChatSegment }) {
  if (segment.type === 'bold') {
    return <strong className="font-semibold">{segment.text}</strong>;
  }
  if (segment.type === 'link') {
    const className = 'underline underline-offset-2';
    return segment.href.startsWith('tel:') ? (
      <a href={segment.href} className={className}>
        {segment.text}
      </a>
    ) : (
      <Link href={segment.href} className={className}>
        {segment.text}
      </Link>
    );
  }
  return <>{segment.text}</>;
}

function Text({ text }: { text: string }) {
  const blocks = parseChatText(text);

  return (
    <>
      {blocks.map((block, index) =>
        block.type === 'paragraph' ? (
          <p key={index}>
            {block.segments.map((segment, segmentIndex) => (
              <Segment key={segmentIndex} segment={segment} />
            ))}
          </p>
        ) : (
          <ul key={index} className="list-disc space-y-1 pl-5">
            {block.items.map((item, itemIndex) => (
              <li key={itemIndex}>
                {item.map((segment, segmentIndex) => (
                  <Segment key={segmentIndex} segment={segment} />
                ))}
              </li>
            ))}
          </ul>
        ),
      )}
    </>
  );
}

/** Une bulle du conseiller ou du client, avec ses produits et sa commande. */
export function MessageBubble({
  message,
  onRetry,
  onFeedback,
  className,
}: MessageBubbleProps) {
  const mine = message.role === 'user';
  const streaming = message.status === 'streaming';
  const failed = message.status === 'error';
  const showFeedback =
    !mine && !streaming && !failed;

  return (
    <div className={cn('flex', mine ? 'justify-end' : 'justify-start')}>
      <article
        aria-label={mine ? 'Votre message' : 'Message du conseiller'}
        className={cn(
          'max-w-[88%] min-w-0 space-y-2 rounded-ui px-3 py-2 text-sm',
          mine
            ? 'bg-brand-navy text-white'
            : 'border border-line bg-white text-ink',
          className,
        )}
      >
        <div className="space-y-2 [overflow-wrap:anywhere]">
          {message.text !== '' && <Text text={message.text} />}
          {streaming && (
            <span
              data-testid="chat-cursor"
              aria-hidden="true"
              className="inline-block h-4 w-0.5 animate-pulse bg-current align-middle motion-reduce:animate-none"
            />
          )}
        </div>

        {message.products && message.products.length > 0 && (
          <ChatProductCards products={message.products} />
        )}

        {message.order && <ChatOrderCard order={message.order} />}

        {failed && (
          <div className="space-y-2">
            <p role="alert" className="font-semibold text-brand-orange-dark">
              La réponse n’a pas pu arriver.
            </p>
            <button
              type="button"
              onClick={() => onRetry(message.id)}
              className="inline-flex min-h-11 items-center rounded-ui border border-brand-navy px-3 font-semibold text-brand-navy hover:bg-surface"
            >
              Réessayer
            </button>
          </div>
        )}

        {showFeedback && (
          <FeedbackButtons
            value={message.feedback ?? null}
            onFeedback={(value) => onFeedback(message.id, value)}
          />
        )}

        <time
          dateTime={message.createdAt}
          className={cn(
            'block text-xs',
            mine ? 'text-right text-white/80' : 'text-stock-order',
          )}
        >
          {formatChatTime(message.createdAt)}
        </time>
      </article>
    </div>
  );
}
