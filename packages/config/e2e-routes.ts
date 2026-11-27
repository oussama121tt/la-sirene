// Liste centrale des pages vérifiées par le test anti-débordement.
// TOUTE NOUVELLE PAGE s'ajoute ici (un test unitaire le vérifie).
export interface PageRoute {
  path: string;
  /** Titre attendu : la page est prête quand il s'affiche. */
  heading: string;
  /** Demande une session d'administrateur. */
  auth?: boolean;
  from?: { page: string; tab: string; link: string };
}

export const ADMIN_ROUTES: PageRoute[] = [
  { path: '/login', heading: 'Connexion' },
  { path: '/', heading: 'Bonjour', auth: true },
  { path: '/tableau-de-bord', heading: 'Bonjour', auth: true },
  { path: '/categories', heading: 'Catégories', auth: true },
  { path: '/compte/mot-de-passe', heading: 'mot de passe', auth: true },
  { path: '/marques', heading: 'Marques', auth: true },
  {
    path: '/categories/[id]/caracteristiques',
    heading: 'Caractéristiques',
    auth: true,
    // Adresse variable : on y arrive en cliquant.
    from: {
      page: '/categories',
      tab: 'Familles',
      link: 'Caractéristiques de Cannes',
    },
  },
  { path: '/page-inexistante', heading: 'Page introuvable', auth: true },
];

export const BOUTIQUE_ROUTES: PageRoute[] = [
  { path: '/', heading: 'Bientôt en ligne' },
  { path: '/categories', heading: 'Catégories' },
  { path: '/panier', heading: 'Panier' },
  { path: '/compte', heading: 'Compte' },
  { path: '/page-inexistante', heading: 'Page introuvable' },
];

export const CHECKED_WIDTHS = [320, 768, 1280];
