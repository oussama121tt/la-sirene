// Confirmation avant de quitter une page qui a des modifications non
// enregistrées : liens internes, retour arrière, fermeture de l'onglet.
//
// Ce module est chargé au démarrage (instrumentation-client.ts) : son écoute
// du retour arrière doit précéder celle de Next, qui retire la page aussitôt.
import { useCallback, useEffect } from 'react';

export const LEAVE_MESSAGE =
  'Des modifications ne sont pas enregistrées. Quitter la page ?';

/** Vrai tant que la page affichée a des modifications non enregistrées. */
let dirty = false;
/** Retour en cours après un refus : ce changement-là ne concerne personne. */
let returning = false;

const ask = () => window.confirm(LEAVE_MESSAGE);

if (typeof window !== 'undefined') {
  // Le navigateur a déjà reculé ; on revient si l'utilisateur refuse.
  window.addEventListener(
    'popstate',
    (event) => {
      if (returning) {
        returning = false;
        event.stopImmediatePropagation();
        return;
      }
      if (!dirty) {
        return;
      }
      if (ask()) {
        dirty = false;
        return;
      }
      returning = true;
      event.stopImmediatePropagation();
      window.history.forward();
    },
    true,
  );
}

/** Pour un bouton « Retour » : vrai si l'on peut partir. */
export const canLeave = () => !dirty || ask();

export function useLeaveGuard(modified: boolean) {
  useEffect(() => {
    dirty = modified;
    return () => {
      dirty = false;
    };
  }, [modified]);

  useEffect(() => {
    // Fermeture de l'onglet, rechargement, autre site.
    const unload = (event: BeforeUnloadEvent) => {
      if (dirty) {
        event.preventDefault();
      }
    };
    // Liens internes : interceptés avant que Next ne navigue.
    const click = (event: MouseEvent) => {
      const link = (event.target as Element).closest?.('a[href]');
      if (!dirty || !link || link.getAttribute('target')) {
        return;
      }
      const url = new URL(
        (link as HTMLAnchorElement).href,
        window.location.href,
      );
      if (
        url.origin !== window.location.origin ||
        url.pathname === window.location.pathname
      ) {
        return;
      }
      if (ask()) {
        dirty = false;
      } else {
        event.preventDefault();
        event.stopPropagation();
      }
    };

    window.addEventListener('beforeunload', unload);
    document.addEventListener('click', click, true);
    return () => {
      window.removeEventListener('beforeunload', unload);
      document.removeEventListener('click', click, true);
    };
  }, []);

  /** Pour une navigation déclenchée par le code : vrai si l'on peut partir. */
  return useCallback(() => !dirty || ask(), []);
}
