'use client';

import { cn } from '@la-sirene/ui/cn';
import { useEffect, useRef, useState } from 'react';
import { MessageBubble } from './MessageBubble';
import type { ChatMessage } from './types';

export interface MessageListProps {
  messages: ChatMessage[];
  onRetry: (id: string) => void;
  onFeedback: (id: string, value: 'up' | 'down') => void;
  className?: string;
}

/** Fil de la conversation, collé en bas sauf si le client est remonté. */
export function MessageList({
  messages,
  onRetry,
  onFeedback,
  className,
}: MessageListProps) {
  const list = useRef<HTMLDivElement>(null);
  const previousCount = useRef(messages.length);
  const [atBottom, setAtBottom] = useState(true);
  const [hasNew, setHasNew] = useState(false);

  useEffect(() => {
    const node = list.current;
    if (!node) {
      return;
    }

    if (atBottom) {
      node.scrollTop = node.scrollHeight;
      setHasNew(false);
    } else if (messages.length > previousCount.current) {
      setHasNew(true);
    }
    previousCount.current = messages.length;
  }, [messages, atBottom]);

  const lastDone = [...messages]
    .reverse()
    .find(
      (message) =>
        message.role === 'assistant' &&
        message.status !== 'streaming' &&
        message.status !== 'error' &&
        message.text !== '',
    );

  function onScroll() {
    const node = list.current;
    if (!node) {
      return;
    }
    const distance =
      node.scrollHeight - node.scrollTop - node.clientHeight;
    const bottom = distance < 48;
    setAtBottom(bottom);
    if (bottom) {
      setHasNew(false);
    }
  }

  return (
    <div className={cn('relative min-h-0', className)}>
      <div
        ref={list}
        data-testid="message-list"
        onScroll={onScroll}
        className="h-full space-y-3 overflow-y-auto overscroll-contain px-3 py-3"
      >
        <p className="sr-only" aria-live="polite" aria-atomic="true">
          {lastDone?.text}
        </p>

        {messages.map((message) => (
          <MessageBubble
            key={message.id}
            message={message}
            onRetry={onRetry}
            onFeedback={onFeedback}
          />
        ))}
      </div>

      {hasNew && (
        <button
          type="button"
          onClick={() => {
            const node = list.current;
            if (node) {
              node.scrollTop = node.scrollHeight;
            }
            setHasNew(false);
            setAtBottom(true);
          }}
          className="absolute bottom-2 left-1/2 inline-flex min-h-11 -translate-x-1/2 items-center rounded-full border border-line bg-white px-3 text-sm font-semibold text-brand-navy shadow-md"
        >
          Nouveaux messages ↓
        </button>
      )}
    </div>
  );
}
