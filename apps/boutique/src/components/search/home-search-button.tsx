'use client';

import { useSearch } from './search-provider';

/**
 * Le champ de l'accueil : il ouvre la même recherche que la loupe de
 * l'en-tête. Sans JavaScript, un formulaire mène à la page de résultats.
 */
export function HomeSearchButton() {
  const { open } = useSearch();
  return (
    <>
      <button
        type="button"
        onClick={open}
        aria-haspopup="dialog"
        className="flex min-h-12 w-full items-center gap-3 rounded-ui border border-ink/60 bg-white px-4 text-left text-sm text-stock-order"
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          className="size-5 shrink-0 fill-none stroke-current stroke-2 text-brand-navy"
          strokeLinecap="round"
        >
          <path d="M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14ZM20 20l-4-4" />
        </svg>
        <span className="sr-only">Rechercher</span>
        <span aria-hidden="true">Rechercher une canne, une turlutte…</span>
      </button>
      <noscript>
        <form action="/recherche" method="get" role="search">
          <label htmlFor="accueil-recherche" className="sr-only">
            Rechercher
          </label>
          <input
            id="accueil-recherche"
            type="search"
            name="q"
            maxLength={100}
            placeholder="Rechercher une canne, une turlutte…"
            className="min-h-12 w-full rounded-ui border border-ink/60 bg-white px-4 text-base"
          />
        </form>
      </noscript>
    </>
  );
}
