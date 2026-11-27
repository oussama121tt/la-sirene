'use client';

// Bulle du futur conseiller. Le panneau est un <dialog> natif (focus piégé),
// fermé par le bouton, Échap ou le retour du téléphone.
import { Button } from '@la-sirene/ui/button';
import { useEffect, useRef } from 'react';

/** Marque l'entrée d'historique ajoutée à l'ouverture du panneau. */
const inHistory = () => Boolean(window.history.state?.chat);

export function ChatBubble() {
  const panel = useRef<HTMLDialogElement>(null);
  const close = () => panel.current?.close();

  useEffect(() => {
    // Retour du téléphone ou du navigateur : on ferme, sans quitter la page.
    const onPopState = () => {
      if (!inHistory()) {
        panel.current?.close();
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  function open() {
    if (!panel.current || panel.current.open) {
      return;
    }
    window.history.pushState({ chat: true }, '');
    panel.current.showModal();
  }

  return (
    <>
      {/* Mobile : au-dessus de la barre du bas et de la zone sûre. */}
      <button
        type="button"
        data-testid="chat-bubble"
        aria-label="Ouvrir le chat"
        aria-haspopup="dialog"
        onClick={open}
        className="fixed right-[max(1rem,env(safe-area-inset-right))] bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-20 size-14 rounded-full bg-gradient-brand p-[3px] shadow-lg transition-transform active:scale-95 lg:right-6 lg:bottom-6"
      >
        <span className="flex size-full items-center justify-center rounded-full bg-white text-brand-navy">
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            className="size-7 fill-none stroke-current stroke-2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M4 5h16v11H9l-5 4zM8 9h8M8 12h5" />
          </svg>
        </span>
      </button>

      <dialog
        ref={panel}
        aria-labelledby="chat-title"
        // Quelle que soit la façon de fermer, on retire l'entrée d'historique.
        onClose={() => {
          if (inHistory()) {
            window.history.back();
          }
        }}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            event.preventDefault();
            close();
          }
        }}
        className="px-safe fixed top-auto bottom-0 mx-auto my-0 max-h-[90dvh] w-full max-w-xl overflow-y-auto rounded-t-ui bg-white pt-4 pb-[calc(1rem+env(safe-area-inset-bottom))] text-ink backdrop:bg-ink/50 open:animate-slide-up lg:right-6 lg:bottom-6 lg:left-auto lg:mx-0 lg:w-96 lg:rounded-ui"
      >
        <div className="space-y-3">
          <h2
            id="chat-title"
            className="text-heading font-semibold text-brand-navy"
          >
            Notre conseiller arrive bientôt
          </h2>
          <p>Vous pourrez bientôt lui poser vos questions ici.</p>
          <Button fullWidth onClick={close}>
            Fermer
          </Button>
        </div>
      </dialog>
    </>
  );
}
