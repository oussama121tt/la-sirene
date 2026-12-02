'use client';

import { Button } from '@la-sirene/ui/button';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { trapTab } from '../../lib/dialog';
import { SearchCombobox, type SearchTechnique } from './search-combobox';

/** Le champ de l'en-tête (ordinateur) : « Rechercher » le met en avant. */
export const HEADER_SEARCH_ID = 'recherche-entete';

const SearchContext = createContext<{ open: () => void }>({
  open: () => undefined,
});

/** Ouvre la recherche : la surface plein écran, ou le champ de l'en-tête. */
export const useSearch = () => useContext(SearchContext);

/**
 * Surface plein écran (téléphone, tablette) : champ en haut avec focus
 * automatique et « Annuler ». À partir de 1024 px, le champ de l'en-tête
 * prend le relais.
 */
function SearchSurface({
  open,
  onClose,
  techniques,
}: {
  open: boolean;
  onClose: () => void;
  techniques: SearchTechnique[];
}) {
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const element = dialog.current;
    if (open && !element?.open) element?.showModal();
    if (!open && element?.open) element.close();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const query = window.matchMedia('(min-width: 1024px)');
    const close = () => query.matches && onClose();
    query.addEventListener('change', close);
    return () => query.removeEventListener('change', close);
  }, [open, onClose]);

  return (
    <dialog
      ref={dialog}
      aria-label="Rechercher"
      onClose={onClose}
      onKeyDown={trapTab}
      className="fixed inset-0 m-0 h-dvh max-h-dvh w-full max-w-none bg-white p-0 text-ink open:block open:animate-reveal lg:hidden lg:open:hidden"
    >
      {open && (
        <div className="h-full overflow-y-auto overscroll-contain pt-[max(0.75rem,env(safe-area-inset-top))] pr-[max(1rem,env(safe-area-inset-right))] pb-[max(1rem,env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))]">
          <SearchCombobox
            variant="surface"
            inputId="recherche-surface"
            techniques={techniques}
            autoFocus
            onDone={onClose}
            trailing={
              <Button variant="ghost" onClick={onClose} className="shrink-0">
                Annuler
              </Button>
            }
          />
        </div>
      )}
    </dialog>
  );
}

export function SearchProvider({
  techniques,
  children,
}: {
  techniques: SearchTechnique[];
  children: ReactNode;
}) {
  const [isOpen, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const open = useCallback(() => {
    if (window.matchMedia('(min-width: 1024px)').matches) {
      document.getElementById(HEADER_SEARCH_ID)?.focus();
    } else {
      setOpen(true);
    }
  }, []);

  return (
    <SearchContext.Provider value={{ open }}>
      {children}
      <SearchSurface open={isOpen} onClose={close} techniques={techniques} />
    </SearchContext.Provider>
  );
}
