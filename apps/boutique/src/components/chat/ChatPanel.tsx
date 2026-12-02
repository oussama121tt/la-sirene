'use client';

import { cn } from '@la-sirene/ui/cn';
import { useEffect, useId, useRef, type ReactNode } from 'react';
import { phoneDisplay, phoneHref } from '../../lib/shop';
import { useShop } from '../shop-provider';

export interface ChatPanelProps {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  className?: string;
}

/**
 * Panneau du conseiller : plein écran sur téléphone, 400 × 640 px ancré en bas
 * à droite sur ordinateur. `<dialog>` natif pour Échap et le piège de focus.
 */
export function ChatPanel({
  open,
  onClose,
  children,
  className,
}: ChatPanelProps) {
  const shop = useShop();
  const dialog = useRef<HTMLDialogElement>(null);
  const previousFocus = useRef<HTMLElement | null>(null);
  const titleId = useId();

  useEffect(() => {
    const node = dialog.current;
    if (!node) {
      return;
    }

    if (open) {
      previousFocus.current =
        document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null;
      if (!node.open && typeof node.showModal === 'function') {
        node.showModal();
      }
      node.querySelector<HTMLElement>('[data-chat-input]')?.focus();
      return;
    }

    if (node.open && typeof node.close === 'function') {
      node.close();
    }
    const previous = previousFocus.current;
    if (previous?.isConnected) {
      previous.focus();
    }
  }, [open]);

  useEffect(
    () => () => {
      const previous = previousFocus.current;
      if (previous?.isConnected) {
        previous.focus();
      }
    },
    [],
  );

  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      onClose={onClose}
      className={cn(
        'fixed inset-0 m-0 h-[100dvh] max-h-[100dvh] w-full max-w-none border-0 bg-white p-0 text-ink backdrop:bg-ink/50',
        'pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]',
        'open:animate-slide-up motion-reduce:open:animate-none',
        'lg:inset-auto lg:right-6 lg:bottom-6 lg:h-[640px] lg:max-h-[640px] lg:w-[400px] lg:rounded-ui',
        className,
      )}
    >
      <div className="flex h-full min-h-0 flex-col overflow-hidden bg-white pt-[env(safe-area-inset-top)] lg:rounded-ui">
        <header className="flex items-start gap-2 border-b border-line px-3 py-2">
          <div className="min-w-0 flex-1">
            <h2
              id={titleId}
              className="font-display text-heading font-semibold text-brand-navy"
            >
              Votre conseiller La Sirène
            </h2>
            <p className="text-xs text-stock-order">
              Assistant automatique. Pour commander ou pour un cas particulier,{' '}
              {shop.phone ? (
                <a
                  href={phoneHref(shop.phone)}
                  className="inline-flex min-h-11 items-center font-semibold text-brand-teal underline underline-offset-2"
                >
                  appelez-nous
                  <span className="sr-only">
                    {' '}
                    au {phoneDisplay(shop.phone)}
                  </span>
                </a>
              ) : (
                'contactez la boutique'
              )}
              .
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="inline-flex size-11 shrink-0 items-center justify-center rounded-ui text-brand-navy hover:bg-surface"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              className="size-5 fill-none stroke-current stroke-2"
              strokeLinecap="round"
            >
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </header>

        <div className="flex min-h-0 flex-1 flex-col">{children}</div>
      </div>
    </dialog>
  );
}
