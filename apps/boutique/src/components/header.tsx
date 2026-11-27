'use client';

import { Button, buttonVariants } from '@la-sirene/ui/button';
import Link from 'next/link';
import { useRef } from 'react';
import { NAV_ITEMS } from '../lib/navigation';
import { SHOP_PHONE } from '../lib/shop';
import { Logo } from './logo';

export function Header() {
  // <dialog> natif : piège le focus et se ferme avec Échap.
  const menu = useRef<HTMLDialogElement>(null);
  const close = () => menu.current?.close();

  return (
    <header className="bg-white">
      <div className="mx-auto grid max-w-5xl grid-cols-[1fr_auto_1fr] items-center gap-2 py-2 pr-[max(0.5rem,env(safe-area-inset-right))] pl-[max(0.5rem,env(safe-area-inset-left))]">
        <Button
          variant="ghost"
          className="justify-self-start"
          aria-haspopup="dialog"
          onClick={() => menu.current?.showModal()}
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
        ref={menu}
        aria-label="Menu"
        className="m-0 h-dvh max-h-dvh w-72 max-w-[85vw] overflow-y-auto bg-white pt-[max(1rem,env(safe-area-inset-top))] pr-4 pb-[max(1rem,env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))] text-ink backdrop:bg-ink/50"
      >
        <Button variant="secondary" onClick={close}>
          Fermer
        </Button>
        <nav aria-label="Menu">
          <ul className="mt-4 space-y-1">
            {NAV_ITEMS.map(({ href, label }) => (
              <li key={href}>
                <Link
                  href={href}
                  onClick={close}
                  className="flex min-h-11 items-center text-lg font-semibold text-brand-navy"
                >
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </dialog>
    </header>
  );
}
