'use client';

import dynamic from 'next/dynamic';
import {
  createContext,
  useCallback,
  useContext,
  useState,
  type ReactNode,
} from 'react';
import type { SearchTechnique } from './search-combobox';

// La surface n'est chargée qu'à la première ouverture : elle n'alourdit pas
// les pages vues sans recherche.
const SearchSurface = dynamic(
  () => import('./search-surface').then((module) => module.SearchSurface),
  { ssr: false },
);

/** Le champ de l'en-tête (ordinateur) : « Rechercher » le met en avant. */
export const HEADER_SEARCH_ID = 'recherche-entete';

const SearchContext = createContext<{ open: () => void }>({
  open: () => undefined,
});

/** Ouvre la recherche : la surface plein écran, ou le champ de l'en-tête. */
export const useSearch = () => useContext(SearchContext);

export function SearchProvider({
  techniques,
  children,
}: {
  techniques: SearchTechnique[];
  children: ReactNode;
}) {
  const [isOpen, setOpen] = useState(false);
  const [wasOpened, setWasOpened] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const open = useCallback(() => {
    if (window.matchMedia('(min-width: 1024px)').matches) {
      // Le champ de l'en-tête se charge à la demande : on attend son arrivée.
      let tries = 0;
      const focus = () => {
        const field = document.getElementById(HEADER_SEARCH_ID);
        if (field) field.focus();
        else if (tries++ < 120) requestAnimationFrame(focus);
      };
      focus();
    } else {
      setWasOpened(true);
      setOpen(true);
    }
  }, []);

  return (
    <SearchContext.Provider value={{ open }}>
      {children}
      {wasOpened && (
        <SearchSurface open={isOpen} onClose={close} techniques={techniques} />
      )}
    </SearchContext.Provider>
  );
}
