// Liste centrale des pages vérifiées par le test anti-débordement.
// TOUTE NOUVELLE PAGE s'ajoute ici (un test unitaire le vérifie).
export interface PageRoute {
  path: string;
  /** Adresse réelle d'une page à adresse variable (boutique). */
  url?: string;
  /** Titre attendu : la page est prête quand il s'affiche. */
  heading: string;
  /** Demande une session d'administrateur. */
  auth?: boolean;
  from?: { page: string; tab?: string; link: string };
}

export const ADMIN_ROUTES: PageRoute[] = [
  { path: '/login', heading: 'Connexion' },
  { path: '/mot-de-passe-oublie', heading: 'Mot de passe oublié' },
  { path: '/reinitialiser-mot-de-passe', heading: 'Nouveau mot de passe' },
  { path: '/', heading: 'Bonjour', auth: true },
  { path: '/tableau-de-bord', heading: 'Bonjour', auth: true },
  { path: '/categories', heading: 'Catégories', auth: true },
  { path: '/compte/mot-de-passe', heading: 'mot de passe', auth: true },
  { path: '/univers', heading: 'Univers', auth: true },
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
  { path: '/produits', heading: 'Produits', auth: true },
  { path: '/produits/nouveau', heading: 'Nouveau produit', auth: true },
  { path: '/commandes', heading: 'Commandes', auth: true },
  {
    path: '/commandes/[id]',
    heading: 'Commande LS-',
    auth: true,
    from: { page: '/commandes', link: 'LS-' },
  },
  { path: '/codes-promo', heading: 'Codes promo', auth: true },
  { path: '/avis', heading: 'Avis', auth: true },
  { path: '/stock', heading: 'Stock', auth: true },
  { path: '/import-export', heading: 'Import / Export', auth: true },
  { path: '/notifications', heading: 'Notifications', auth: true },
  { path: '/reglages', heading: 'Réglages', auth: true },
  { path: '/taches-en-echec', heading: 'Tâches en échec', auth: true },
  {
    path: '/produits/[id]',
    heading: 'Canne surfcasting Alcedo Ocean',
    auth: true,
    from: {
      page: '/produits',
      link: 'Modifier Canne surfcasting Alcedo Ocean',
    },
  },
  { path: '/page-inexistante', heading: 'Page introuvable', auth: true },
];

export const BOUTIQUE_ROUTES: PageRoute[] = [
  { path: '/', heading: "L'aventure commence ici." },
  { path: '/categories', heading: 'Catégories' },
  { path: '/produits', heading: 'Tous nos produits' },
  { path: '/promos', heading: 'Promos' },
  { path: '/recherche', heading: 'Recherche' },
  { path: '/marque/[slug]', url: '/marque/akami', heading: 'Akami' },
  { path: '/univers/[slug]', url: '/univers/camping', heading: 'Camping' },
  { path: '/categorie/[slug]', url: '/categorie/leurres', heading: 'Leurres' },
  {
    path: '/produit/[slug]',
    url: '/produit/turlutte-sele-eging',
    heading: 'Turlutte Sele Eging Pro',
  },
  { path: '/panier', heading: 'Panier' },
  { path: '/commande/livraison', heading: 'Livraison' },
  { path: '/commande/recapitulatif', heading: 'Récapitulatif' },
  {
    path: '/commande/confirmation/[numero]',
    url: '/commande/confirmation/LS-2026-000000',
    heading: 'Commande enregistrée',
  },
  { path: '/inscription', heading: 'Inscription' },
  { path: '/connexion', heading: 'Connexion' },
  { path: '/mot-de-passe-oublie', heading: 'Mot de passe oublié' },
  {
    path: '/reinitialiser-mot-de-passe',
    url: '/reinitialiser-mot-de-passe?jeton=test',
    heading: 'Nouveau mot de passe',
  },
  { path: '/compte', heading: 'Compte', auth: true },
  { path: '/compte/informations', heading: 'Mes informations', auth: true },
  { path: '/compte/adresses', heading: 'Mes adresses', auth: true },
  { path: '/compte/commandes', heading: 'Mes commandes', auth: true },
  {
    path: '/compte/commandes/[numero]',
    url: '/compte/commandes/LS-2026-000000',
    heading: 'Détail de la commande',
    auth: true,
  },
  { path: '/compte/envies', heading: 'Mes envies', auth: true },
  {
    path: '/compte/donnees-personnelles',
    heading: 'Données personnelles',
    auth: true,
  },
  { path: '/livraison-paiement', heading: 'Livraison et paiement' },
  { path: '/contact', heading: 'Contact' },
  { path: '/a-propos', heading: 'À propos' },
  { path: '/cgv', heading: 'Conditions générales de vente – La Sirène' },
  { path: '/mentions-legales', heading: 'Mentions légales – La Sirène' },
  { path: '/confidentialite', heading: 'Politique de confidentialité – La Sirène' },
  { path: '/cookies', heading: 'Cookies et stockage dans le navigateur – La Sirène' },
  { path: '/page-inexistante', heading: 'Page introuvable' },
];

// 1024 px : le tableau et les deux colonnes apparaissent.
export const CHECKED_WIDTHS = [320, 768, 1024, 1280, 1440];
