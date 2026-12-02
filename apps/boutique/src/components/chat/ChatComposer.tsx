'use client';

import { cn } from '@la-sirene/ui/cn';
import {
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from 'react';

export interface ChatComposerProps {
  onSend: (text: string) => void | Promise<void>;
  onStop: () => void;
  busy: boolean;
  maxLength?: number;
  className?: string;
}

const MAX_HEIGHT = 128;

/** Saisie du message : Entrée envoie sur ordinateur, bouton sur téléphone. */
export function ChatComposer({
  onSend,
  onStop,
  busy,
  maxLength = 500,
  className,
}: ChatComposerProps) {
  const [value, setValue] = useState('');
  const [coarsePointer, setCoarsePointer] = useState(false);
  const input = useRef<HTMLTextAreaElement>(null);
  const inputId = useId();

  useEffect(() => {
    const media = window.matchMedia?.('(pointer: coarse)');
    setCoarsePointer(media?.matches ?? false);
  }, []);

  function resize(node: HTMLTextAreaElement) {
    node.style.height = 'auto';
    node.style.height = `${Math.min(node.scrollHeight || 0, MAX_HEIGHT)}px`;
  }

  function send() {
    const text = value.trim();
    if (text === '' || busy) {
      return;
    }
    void onSend(text);
    setValue('');
    if (input.current) {
      input.current.style.height = 'auto';
    }
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    send();
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (
      event.key === 'Enter' &&
      !event.shiftKey &&
      !coarsePointer
    ) {
      event.preventDefault();
      send();
    }
  }

  const canSend = value.trim() !== '';

  return (
    <form
      onSubmit={onSubmit}
      className={cn(
        'border-t border-line bg-white px-3 pt-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))]',
        className,
      )}
    >
      <div className="flex items-end gap-2">
        <label htmlFor={inputId} className="sr-only">
          Votre message
        </label>
        <textarea
          ref={input}
          id={inputId}
          data-chat-input
          rows={1}
          maxLength={maxLength}
          value={value}
          placeholder="Écrivez votre message…"
          onChange={(event) => {
            setValue(event.target.value);
            resize(event.target);
          }}
          onKeyDown={onKeyDown}
          className="max-h-32 min-h-11 min-w-0 flex-1 resize-none rounded-ui border border-ink/60 bg-white px-3 py-2 text-base text-ink"
        />

        {busy ? (
          <button
            type="button"
            onClick={onStop}
            aria-label="Arrêter"
            className="inline-flex size-11 shrink-0 items-center justify-center rounded-ui bg-brand-orange-dark text-white transition-transform active:scale-[0.98]"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              className="size-5 fill-current"
            >
              <rect x="6" y="6" width="12" height="12" rx="1" />
            </svg>
          </button>
        ) : (
          <button
            type="submit"
            disabled={!canSend}
            aria-label="Envoyer"
            className="inline-flex size-11 shrink-0 items-center justify-center rounded-ui bg-brand-navy text-white transition-transform active:scale-[0.98] disabled:pointer-events-none disabled:opacity-60"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              className="size-5 fill-none stroke-current stroke-2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M4 12h15M13 6l6 6-6 6" />
            </svg>
          </button>
        )}
      </div>

      {value.length >= 400 && (
        <p
          aria-live="polite"
          className="mt-1 text-right text-xs tabular-nums text-stock-order"
        >
          {value.length} / {maxLength}
        </p>
      )}
    </form>
  );
}
