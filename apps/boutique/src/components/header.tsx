'use client';

import { Button, buttonVariants } from '@la-sirene/ui/button';
import { cn } from '@la-sirene/ui/cn';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { Suspense, useRef, useSyncExternalStore, type MouseEvent } from 'react';
import { trapTab } from '../lib/dialog';
import type { MenuData } from '../lib/menu';
import { phoneHref } from '../lib/shop';
import { useCart } from './cart-provider';
import { CartBadge } from './commande/CartBadge';
import { Logo } from './logo';
import { useShop } from './shop-provider';
import { MenuContent } from './menu-drawer';
import { SiteTabs } from './site-tabs';
import { HEADER_SEARCH_ID, useSearch } from './search/search-provider';

// Le champ de l'en-tête n'existe qu'à partir de 1024 px : sur téléphone, son
// code n'est jamais chargé (la loupe ouvre la surface de recherche).
const SearchCombobox = dynamic(
  () =>
    import('./search/search-combobox').then((module) => module.SearchCombobox),
  { ssr: false },
);
const WIDE = '(min-width: 1024px)';
const subscribeWide = (notify: () => void) => {
  const query = window.matchMedia(WIDE);
  query.addEventListener('change', notify);
  return () => query.removeEventListener('change', notify);
};
const isWide = () => window.matchMedia(WIDE).matches;

/**
 * Le champ de l'en-tête (ordinateur). Sur la page des résultats, il garde la
 * recherche en cours : c'est là qu'on la modifie.
 */
function HeaderSearch({
  techniques,
}: {
  techniques: NonNullable<MenuData>['techniques'];
}) {
  const pathname = usePathname();
  const params = useSearchParams();
  const query = pathname === '/recherche' ? (params.get('q') ?? '') : '';
  return (
    <SearchCombobox
      key={query}
      variant="inline"
      inputId={HEADER_SEARCH_ID}
      initialQuery={query}
      techniques={techniques}
    />
  );
}

export function Header({ menu }: { menu: MenuData | null }) {
  // <dialog> natif : focus piégé, Échap, et retour du focus sur le bouton.
  const drawer = useRef<HTMLDialogElement>(null);
  const close = () => drawer.current?.close();
  const { open: openSearch } = useSearch();
  const shop = useShop();
  const { count } = useCart();
  const wide = useSyncExternalStore(subscribeWide, isWide, () => false);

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
      <div className="mx-auto grid max-w-5xl grid-cols-[1fr_auto_1fr] lg:grid-cols-[auto_auto_minmax(0,1fr)_auto] items-center gap-2 py-2 pr-[max(0.5rem,env(safe-area-inset-right))] pl-[max(0.5rem,env(safe-area-inset-left))]">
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
        <div className="hidden min-h-11 min-w-0 lg:block lg:px-4">
          {wide && (
            <Suspense>
              <HeaderSearch techniques={menu?.techniques ?? []} />
            </Suspense>
          )}
        </div>
        <div className="flex items-center justify-self-end">
          <Button
            variant="ghost"
            aria-haspopup="dialog"
            onClick={openSearch}
            className="lg:hidden"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              className="size-6 fill-none stroke-current stroke-2"
              strokeLinecap="round"
            >
              <path d="M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14ZM20 20l-4-4" />
            </svg>
            <span className="sr-only">Rechercher</span>
          </Button>
          {shop.phone && (
            <a
              href={phoneHref(shop.phone)}
              className={buttonVariants({ variant: 'ghost' })}
            >
              Appeler
            </a>
          )}
          {/* Sur téléphone, le panier est déjà dans la barre du bas. */}
          <Link
            prefetch={false}
            href="/panier"
            className={cn(
              buttonVariants({ variant: 'ghost' }),
              'hidden lg:inline-flex',
            )}
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              className="size-6 fill-none stroke-current stroke-2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M3 4h2l2.5 11h10L20 8H6M9 20h.01M17 20h.01" />
            </svg>
            <span className="sr-only">Panier</span>
            <CartBadge
              count={count}
              label={`${count} article${count > 1 ? 's' : ''} dans le panier`}
            />
          </Link>
        </div>
      </div>

      <div aria-hidden="true" className="h-[3px] bg-gradient-brand" />

      <SiteTabs universes={menu?.universes ?? []} />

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
