// Mesure exécutée dans la page : rien ne doit dépasser en largeur, et aucun
// mot d'un bouton, d'un onglet ou d'un lien de menu ne doit être coupé.
// On compare à la largeur DEMANDÉE : sur mobile, un contenu trop large agrandit
// window.innerWidth, et la seule comparaison avec lui passerait à tort.
export function overflow(expected: number) {
  const dialog = document.querySelector('dialog[open]');

  // Un mot réparti sur deux lignes donne deux rectangles à des hauteurs
  // différentes. Les noms saisis par les utilisateurs ne sont pas concernés.
  const brokenWords: string[] = [];
  const controls = (dialog ?? document).querySelectorAll(
    'button, nav a, a.rounded-ui, label, th, [data-badge]',
  );
  for (const control of controls) {
    if (!control.getClientRects().length) {
      continue;
    }
    const walker = document.createTreeWalker(control, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      // « data-name » : un nom saisi, qui a le droit de se couper.
      if (node.parentElement?.closest('[data-name]')) {
        continue;
      }
      for (const match of node.textContent!.matchAll(/\p{L}{2,20}/gu)) {
        const range = document.createRange();
        range.setStart(node, match.index);
        range.setEnd(node, match.index + match[0].length);
        const lines = new Set(
          [...range.getClientRects()]
            .filter((rect) => rect.width > 1)
            .map((rect) => Math.round(rect.top)),
        );
        if (lines.size > 1) {
          brokenWords.push(match[0]);
        }
      }
    }
  }

  return {
    viewport: window.innerWidth - expected,
    page: Math.max(
      0,
      document.documentElement.scrollWidth -
        Math.min(window.innerWidth, expected),
    ),
    dialog: dialog ? Math.max(0, dialog.scrollWidth - dialog.clientWidth) : 0,
    brokenWords,
  };
}

export const NO_OVERFLOW = {
  viewport: 0,
  page: 0,
  dialog: 0,
  brokenWords: [] as string[],
};
