export const NAV_ITEMS = [
  { href: '/', label: 'Accueil', icon: 'M3 11 12 3l9 8M5 10v10h14V10' },
  {
    href: '/categories',
    label: 'Catégories',
    icon: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
  },
  {
    href: '/panier',
    label: 'Panier',
    icon: 'M3 4h2l2.5 11h10L20 8H6M9 20h.01M17 20h.01',
  },
  {
    href: '/compte',
    label: 'Compte',
    icon: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4 21c0-4 3.5-6 8-6s8 2 8 6',
  },
] as const;

/** Pages qui dépendent d'un onglet : les catégories mènent aux listes. */
const SECTIONS: Record<string, string[]> = {
  '/categories': ['/categories', '/categorie'],
};

export function isActive(pathname: string, href: string): boolean {
  if (href === '/') {
    return pathname === '/';
  }
  return (SECTIONS[href] ?? [href]).some(
    (base) => pathname === base || pathname.startsWith(`${base}/`),
  );
}
