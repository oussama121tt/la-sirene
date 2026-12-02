'use client';

import { Button, buttonVariants } from '@la-sirene/ui/button';
import Link from 'next/link';
import { useRef, type KeyboardEvent, type MouseEvent } from 'react';
import type { MenuData } from '../lib/menu';
import { SHOP_PHONE } from '../lib/shop';
import { Logo } from './logo';
import { MenuContent } from './menu-drawer';

export function Header({ menu }: { menu: MenuData | null }) {
  // <dialog> natif : focus piégé, Échap, et retour du focus sur le bouton.
  const drawer = useRef<HTMLDialogElement>(null);
  const close = () => drawer.current?.close();

  /** Tab reste dans le tiroir : de la fin on revient au début, et inversement. */
  const trapTab = (event: KeyboardEvent<HTMLDialogElement>) => {
    if (event.key !== 'Tab') {
      return;
    }
    const focusable = [
      ...event.currentTarget.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled])',
      ),
    ];
    const first = focusable[0];
    const last = focusable.at(-1);
    const active = document.activeElement;
    if (event.shiftKey && active === first) {
      event.preventDefault();
      last?.focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first?.focus();
    }
  };

  /** Un toucher sur le fond (hors du tiroir) le referme. */
  const onBackdrop = (event: MouseEvent<HTMLDialogElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const outside =
      event.clientX < box.left ||
      event.clientX > box.right ||
      event.clientY < box.top ||
      event.clientY > box.bottom;
    if (event.target === event.currentTarget && outside) {
      close();
    }
  };

  return (
    <header className="bg-white">
      <div className="mx-auto grid max-w-5xl grid-cols-[1fr_auto_1fr] items-center gap-2 py-2 pr-[max(0.5rem,env(safe-area-inset-right))] pl-[max(0.5rem,env(safe-area-inset-left))]">
        <Button
          variant="ghost"
          className="justify-self-start"
          aria-haspopup="dialog"
          onClick={() => drawer.current?.showModal()}
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            className="size-6 stroke-current stroke-2"
          >
            <path d="M4 7h16M4 12h16M4 17h16" />
          </svg>
          <span className="sr-only">Menu</span>
        </Button>
        <Link
          prefetch={false}
          href="/"
          className="flex min-h-11 min-w-11 items-center justify-center rounded-full"
        >
          <Logo />
        </Link>
        <a
          href={`tel:${SHOP_PHONE}`}
          className={buttonVariants({
            variant: 'ghost',
            className: 'justify-self-end',
          })}
        >
          Appeler
        </a>
      </div>

      <div aria-hidden="true" className="h-[3px] bg-gradient-brand" />

      <dialog
        ref={drawer}
        aria-label="Menu"
        onClick={onBackdrop}
        onKeyDown={trapTab}
        className="m-0 h-dvh max-h-dvh w-80 max-w-[88vw] overflow-y-auto overscroll-contain bg-white pt-[max(1rem,env(safe-area-inset-top))] pr-4 pb-[max(1rem,env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))] text-ink backdrop:bg-ink/50 open:animate-slide-in-left"
      >
        <Button variant="secondary" onClick={close}>
          Fermer
        </Button>
        <MenuContent menu={menu} onNavigate={close} />
      </dialog>
    </header>
  );
}
