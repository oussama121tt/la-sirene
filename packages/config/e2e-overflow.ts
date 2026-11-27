// Mesure exécutée dans la page : rien ne doit dépasser en largeur.
// On compare à la largeur DEMANDÉE : sur mobile, un contenu trop large agrandit
// window.innerWidth, et la seule comparaison avec lui passerait à tort.
export function overflow(expected: number) {
  const dialog = document.querySelector('dialog[open]');
  return {
    viewport: window.innerWidth - expected,
    page: Math.max(
      0,
      document.documentElement.scrollWidth -
        Math.min(window.innerWidth, expected),
    ),
    dialog: dialog ? Math.max(0, dialog.scrollWidth - dialog.clientWidth) : 0,
  };
}

export const NO_OVERFLOW = { viewport: 0, page: 0, dialog: 0 };
