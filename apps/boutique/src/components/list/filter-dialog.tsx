'use client';

import { Button } from '@la-sirene/ui/button';
import { useEffect, useId, useRef, type ReactNode } from 'react';
import { trapTab } from '../../lib/dialog';

/**
 * Panneau plein écran qui monte du bas (téléphone, tablette) : en-tête et pied
 * fixes, filtres défilants au milieu. Masqué dès 1024 px (colonne de gauche).
 */
export function FilterDialog({
  open,
  onClose,
  title,
  footer,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  footer: ReactNode;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const element = dialog.current;
    if (open && !element?.open) element?.showModal();
    if (!open && element?.open) element.close();
  }, [open]);

  // Le panneau n'existe pas au-delà de 1024 px.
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
      aria-labelledby={titleId}
      onClose={onClose}
      onKeyDown={trapTab}
      className="fixed inset-0 m-0 h-dvh max-h-dvh w-full max-w-none flex-col bg-white p-0 text-ink open:flex open:animate-slide-up lg:hidden lg:open:hidden"
    >
      {open && (
        <>
          <div className="flex items-center justify-between gap-3 border-b border-line py-2 pr-[max(1rem,env(safe-area-inset-right))] pl-[max(1rem,env(safe-area-inset-left))]">
            <h2
              id={titleId}
              className="min-w-0 text-heading font-semibold text-brand-navy"
            >
              {title}
            </h2>
            <Button variant="ghost" onClick={onClose}>
              Fermer
            </Button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain py-2 pr-[max(1rem,env(safe-area-inset-right))] pl-[max(1rem,env(safe-area-inset-left))]">
            {children}
          </div>
          <div className="flex gap-3 border-t border-line py-3 pr-[max(1rem,env(safe-area-inset-right))] pb-[max(0.75rem,env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))]">
            {footer}
          </div>
        </>
      )}
    </dialog>
  );
}
