'use client';

// Panneau qui monte du bas sur mobile et glisse depuis le côté sur ordinateur.
// <dialog> natif : focus piégé, fermeture avec Échap.
import { useEffect, useId, useRef, type ReactNode } from 'react';
import { Button } from './button';

export function Sheet({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    if (open && !dialog.current?.open) {
      dialog.current?.showModal();
    } else if (!open && dialog.current?.open) {
      dialog.current.close();
    }
  }, [open]);

  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      onClose={onClose}
      className="px-safe fixed top-auto bottom-0 mx-auto my-0 max-h-[90dvh] w-full max-w-xl overflow-y-auto overscroll-contain rounded-t-ui bg-white pt-0 pb-[calc(1rem+env(safe-area-inset-bottom))] text-ink backdrop:bg-ink/50 open:animate-slide-up lg:top-0 lg:right-0 lg:left-auto lg:mx-0 lg:h-dvh lg:max-h-dvh lg:max-w-md lg:rounded-none lg:open:animate-slide-in-right"
    >
      {open && (
        <div className="space-y-4">
          {/* Reste en haut : on peut fermer même en paysage. */}
          <div className="sticky top-0 z-10 flex items-center justify-between gap-3 bg-white pt-3 pb-1">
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
          {children}
        </div>
      )}
    </dialog>
  );
}
