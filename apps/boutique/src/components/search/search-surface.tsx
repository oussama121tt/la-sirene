'use client';

import { Button } from '@la-sirene/ui/button';
import { useEffect, useRef } from 'react';
import { trapTab } from '../../lib/dialog';
import { SearchCombobox, type SearchTechnique } from './search-combobox';

/**
 * Surface plein écran (téléphone, tablette) : champ en haut avec focus
 * automatique et « Annuler ». À partir de 1024 px, le champ de l'en-tête
 * prend le relais.
 */
export function SearchSurface({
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
