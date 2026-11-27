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
      className="fixed top-auto bottom-0 m-0 max-h-[90dvh] w-full max-w-none overflow-y-auto rounded-t-ui bg-white p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] text-ink backdrop:bg-ink/50 open:animate-slide-up lg:top-0 lg:right-0 lg:left-auto lg:h-dvh lg:max-h-dvh lg:w-[28rem] lg:rounded-none lg:open:animate-slide-in-right"
    >
      {open && (
        <div className="space-y-4">
          <div className="flex items-start justify-between gap-3">
            <h2 id={titleId} className="text-xl font-semibold text-brand-navy">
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
