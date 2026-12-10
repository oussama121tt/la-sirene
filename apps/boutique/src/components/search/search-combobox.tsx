'use client';

import { Button } from '@la-sirene/ui/button';
import { cn } from '@la-sirene/ui/cn';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  useEffect,
  useId,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import { formatPrice } from '../../lib/price';
import {
  addRecentSearch,
  clearRecentSearches,
  getRecentSearches,
} from '../../lib/search-history';
import { MIN_CHARS, useSuggestions } from './use-suggestions';

export interface SearchTechnique {
  name: string;
  slug: string;
}

interface Item {
  id: string;
  href: string;
  /** Pour l'annonce et le test. */
  label: string;
  node: ReactNode;
}

const OPTION =
  'flex min-h-11 items-center gap-3 rounded-ui px-3 py-2 hover:bg-surface focus-visible:ring-2 focus-visible:ring-brand-teal aria-selected:bg-surface aria-selected:ring-2 aria-selected:ring-brand-teal';

const SEARCH_ICON = (
  <svg
    aria-hidden="true"
    viewBox="0 0 24 24"
    className="size-5 shrink-0 fill-none stroke-current stroke-2"
    strokeLinecap="round"
  >
    <path d="M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14ZM20 20l-4-4" />
  </svg>
);

/**
 * Champ de recherche avec suggestions (motif ARIA « combobox » avec liste) :
 * flèches haut et bas, Entrée, Échap. Sans saisie : recherches récentes et
 * raccourcis vers les techniques.
 */
export function SearchCombobox({
  variant,
  techniques,
  inputId,
  autoFocus = false,
  onDone,
  trailing,
  initialQuery = '',
  label = 'Rechercher',
}: {
  /** « surface » : plein écran sur téléphone ; « inline » : dans l'en-tête. */
  variant: 'surface' | 'inline';
  techniques: SearchTechnique[];
  inputId: string;
  autoFocus?: boolean;
  /** Appelé après un choix : la surface se ferme. */
  onDone?: () => void;
  /** À droite du champ (« Annuler »). */
  trailing?: ReactNode;
  /** Texte de départ (la recherche en cours sur la page de résultats). */
  initialQuery?: string;
  /** Nom accessible du champ. */
  label?: string;
}) {
  const router = useRouter();
  const uid = useId();
  const listId = `${uid}-liste`;
  const [query, setQuery] = useState(initialQuery);
  const [active, setActive] = useState(-1);
  const [focused, setFocused] = useState(variant === 'surface');
  const [dismissed, setDismissed] = useState(false);
  const [recent, setRecent] = useState<string[]>([]);
  const suggestions = useSuggestions(query);

  useEffect(() => setRecent(getRecentSearches()), []);
  // De nouvelles suggestions : l'option active n'a plus de sens.
  useEffect(() => setActive(-1), [suggestions.data]);

  const text = query.trim();
  const searching = text.length >= MIN_CHARS;
  const data = suggestions.data;

  const items: Item[] = [];
  if (searching && data) {
    for (const product of data.products) {
      items.push({
        id: `${uid}-p${items.length}`,
        href: product.href,
        label: product.name,
        node: (
          <>
            {product.image ? (
              // eslint-disable-next-line @next/next/no-img-element -- images déjà redimensionnées par l'API
              <img
                src={product.image.urls['400']}
                alt=""
                width={40}
                height={40}
                className="size-10 shrink-0 rounded-ui object-cover"
              />
            ) : (
              <span
                aria-hidden="true"
                className="size-10 shrink-0 rounded-ui bg-surface"
              />
            )}
            <span className="min-w-0 flex-1 wrap-anywhere">{product.name}</span>
            <span className="shrink-0 text-sm text-stock-order">
              {formatPrice(product.price)}
            </span>
          </>
        ),
      });
    }
  }
  const groups = [{ title: 'Produits', start: 0, count: items.length }];
  if (searching && data) {
    for (const [title, list] of [
      ['Catégories', data.categories],
      ['Marques', data.brands],
    ] as const) {
      const start = items.length;
      for (const entry of list) {
        items.push({
          id: `${uid}-${title[0]}${items.length}`,
          href: entry.href,
          label: entry.name,
          node: <span className="min-w-0 wrap-anywhere">{entry.name}</span>,
        });
      }
      groups.push({ title, start, count: items.length - start });
    }
  }
  const suggestionCount = items.length;
  const allHref = `/recherche?q=${encodeURIComponent(text)}`;
  if (searching) {
    items.push({
      id: `${uid}-tous`,
      href: allHref,
      label: `Voir tous les résultats pour « ${text} »`,
      node: (
        <>
          {SEARCH_ICON}
          <span className="min-w-0 font-semibold wrap-anywhere text-brand-navy">
            Voir tous les résultats pour « {text} »
          </span>
        </>
      ),
    });
  }

  const showList =
    searching && !dismissed && (variant === 'surface' || focused);
  const showIdle =
    !searching && (variant === 'surface' || focused) && !dismissed;

  const go = (href: string, remember = true) => {
    if (remember && text.length >= MIN_CHARS) setRecent(addRecentSearch(text));
    setDismissed(true);
    onDone?.();
    router.push(href);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      if (!items.length) return;
      event.preventDefault();
      setDismissed(false);
      const step = event.key === 'ArrowDown' ? 1 : -1;
      setActive((current) =>
        current === -1
          ? step === 1
            ? 0
            : items.length - 1
          : (current + step + items.length) % items.length,
      );
    } else if (event.key === 'Enter') {
      event.preventDefault();
      if (active >= 0 && items[active]) {
        go(items[active].href, items[active].href === allHref);
      } else if (text) {
        go(`/recherche?q=${encodeURIComponent(text)}`);
      }
    } else if (event.key === 'Escape' && variant === 'inline') {
      // Échap ferme d'abord la liste, puis vide le champ.
      if (showList || showIdle) {
        event.preventDefault();
        setDismissed(true);
        setActive(-1);
      } else if (query) {
        event.preventDefault();
        setQuery('');
      }
    }
  };

  const status =
    suggestions.status === 'loading'
      ? ''
      : suggestions.status === 'error'
        ? 'Les suggestions sont indisponibles.'
        : searching && suggestions.status === 'ready'
          ? suggestionCount === 0
            ? 'Aucune suggestion'
            : `${suggestionCount} suggestion${suggestionCount > 1 ? 's' : ''}`
          : '';

  const panel = (
    <div
      className={cn(
        variant === 'inline' &&
          'absolute inset-x-0 top-full z-30 mt-1 max-h-[70dvh] overflow-y-auto rounded-ui border border-line bg-white p-2 shadow-lg',
        variant === 'surface' && 'mt-2',
      )}
    >
      {showList && (
        <>
          {suggestions.status === 'error' && (
            <p className="px-3 py-2 text-stock-order">
              Les suggestions sont indisponibles. Lancez la recherche pour voir
              les résultats.
            </p>
          )}
          <div
            id={listId}
            role="listbox"
            aria-label="Suggestions"
            hidden={suggestions.status === 'error'}
          >
            {groups
              .filter((group) => group.count > 0)
              .map((group) => (
                <div
                  key={group.title}
                  role="group"
                  aria-label={group.title}
                  className="mb-2"
                >
                  <p
                    aria-hidden="true"
                    className="px-3 pt-1 text-sm font-semibold text-stock-order"
                  >
                    {group.title}
                  </p>
                  {items
                    .slice(group.start, group.start + group.count)
                    .map((item) => {
                      const index = items.indexOf(item);
                      return (
                        <Link
                          key={item.id}
                          id={item.id}
                          role="option"
                          aria-selected={active === index}
                          prefetch={false}
                          href={item.href}
                          onClick={() => go(item.href, false)}
                          className={OPTION}
                        >
                          {item.node}
                        </Link>
                      );
                    })}
                </div>
              ))}
            {suggestions.status !== 'loading' && suggestionCount === 0 && (
              <p className="px-3 py-2 text-stock-order">
                Aucune suggestion pour « {text} ».
              </p>
            )}
            {(() => {
              const index = items.length - 1;
              const item = items[index];
              return (
                <Link
                  id={item.id}
                  role="option"
                  aria-selected={active === index}
                  prefetch={false}
                  href={item.href}
                  onClick={() => go(item.href)}
                  className={OPTION}
                >
                  {item.node}
                </Link>
              );
            })()}
          </div>
        </>
      )}

      {showIdle && (
        <div className="space-y-4 px-1">
          {recent.length > 0 && (
            <section aria-labelledby={`${uid}-recent`}>
              <div className="flex items-center justify-between gap-3">
                <h2
                  id={`${uid}-recent`}
                  className="text-sm font-semibold text-stock-order"
                >
                  Recherches récentes
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    clearRecentSearches();
                    setRecent([]);
                  }}
                  className="min-h-11 px-2 font-semibold text-brand-teal focus-visible:ring-2 focus-visible:ring-brand-teal"
                >
                  Effacer
                </button>
              </div>
              <ul>
                {recent.map((entry) => (
                  <li key={entry}>
                    <Link
                      prefetch={false}
                      href={`/recherche?q=${encodeURIComponent(entry)}`}
                      onClick={() => {
                        setRecent(addRecentSearch(entry));
                        setDismissed(true);
                        onDone?.();
                      }}
                      className={OPTION}
                    >
                      {SEARCH_ICON}
                      <span className="min-w-0 wrap-anywhere">{entry}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {techniques.length > 0 && (
            <section aria-labelledby={`${uid}-techniques`}>
              <h2
                id={`${uid}-techniques`}
                className="text-sm font-semibold text-stock-order"
              >
                Nos techniques
              </h2>
              <ul className="mt-1 flex flex-wrap gap-2">
                {techniques.map((technique) => (
                  <li key={technique.slug}>
                    <Link
                      prefetch={false}
                      href={`/categorie/${technique.slug}`}
                      onClick={() => {
                        setDismissed(true);
                        onDone?.();
                      }}
                      className="inline-flex min-h-11 items-center rounded-full border border-line bg-white px-4 font-semibold text-brand-navy hover:shadow-md focus-visible:ring-2 focus-visible:ring-brand-teal"
                    >
                      {technique.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
    </div>
  );

  return (
    <div
      className={cn('relative min-w-0', variant === 'surface' && 'w-full')}
      onBlur={(event) => {
        // Le focus sort du composant : la liste se ferme (en-tête seulement).
        if (
          variant === 'inline' &&
          !event.currentTarget.contains(event.relatedTarget)
        ) {
          setFocused(false);
        }
      }}
    >
      <form
        role="search"
        action="/recherche"
        method="get"
        onSubmit={(event) => {
          event.preventDefault();
          if (text) go(`/recherche?q=${encodeURIComponent(text)}`);
        }}
        className="flex items-center gap-2"
      >
        <label htmlFor={inputId} className="sr-only">
          {label}
        </label>
        <input
          id={inputId}
          name="q"
          type="search"
          role="combobox"
          aria-expanded={showList}
          aria-controls={showList ? listId : undefined}
          aria-autocomplete="list"
          aria-activedescendant={
            showList && active >= 0 ? items[active]?.id : undefined
          }
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          enterKeyHint="search"
          maxLength={100}
          // eslint-disable-next-line jsx-a11y/no-autofocus -- la surface s'ouvre pour chercher
          autoFocus={autoFocus}
          placeholder="Rechercher une canne, une turlutte…"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setActive(-1);
            setDismissed(false);
          }}
          onFocus={() => {
            setFocused(true);
            setDismissed(false);
          }}
          onKeyDown={onKeyDown}
          className="min-h-11 min-w-0 flex-1 rounded-ui border border-ink/60 bg-white px-4 text-base placeholder:text-sm"
        />
        <Button type="submit" className="shrink-0 px-3">
          {SEARCH_ICON}
          <span className="sr-only">Lancer la recherche</span>
        </Button>
        {trailing}
      </form>
      <p role="status" aria-live="polite" className="sr-only">
        {status}
      </p>
      {/* En ligne, une boîte vide masquerait les onglets en dessous. */}
      {(variant === 'surface' || showList || showIdle) && panel}
    </div>
  );
}
