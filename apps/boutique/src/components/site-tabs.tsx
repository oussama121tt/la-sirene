'use client';

import { cn } from '@la-sirene/ui/cn';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import type { MenuUniverse } from '../lib/menu';
import { isActive } from '../lib/navigation';
import { Icon } from './catalogue/icons';

export const SITE_TABS = [
  { href: '/', label: 'Accueil' },
  { href: '/categories', label: 'Catégories' },
  { href: '/promos', label: 'Promos' },
  { href: '/livraison-paiement', label: 'Livraison et paiement' },
  { href: '/contact', label: 'Contact' },
  { href: '/a-propos', label: 'À propos' },
] as const;

const TAB =
  'relative flex min-h-11 items-center rounded-ui px-3 text-sm xl:px-5 whitespace-nowrap transition-colors hover:text-brand-navy focus-visible:ring-2 focus-visible:ring-brand-teal focus-visible:-outline-offset-2';

/**
 * Onglets des pages, centrés sous la ligne de l'en-tête, à partir de 1024 px.
 * Les univers viennent en premier ; la flèche de chacun déplie ses familles
 * (et, pour Pêche, ses techniques). Sur téléphone et tablette, la barre du
 * bas et le tiroir font ce travail.
 */
export function SiteTabs({ universes = [] }: { universes?: MenuUniverse[] }) {
  const pathname = usePathname();
  const [open, setOpen] = useState<string | null>(null);
  const root = useRef<HTMLElement>(null);

  // Le panneau se ferme à la navigation, à Échap et au clic à côté.
  useEffect(() => setOpen(null), [pathname]);
  useEffect(() => {
    if (!open) return;
    const close = (event: KeyboardEvent | MouseEvent) => {
      if (event instanceof KeyboardEvent && event.key !== 'Escape') return;
      if (
        event instanceof MouseEvent &&
        root.current?.contains(event.target as Node)
      ) {
        return;
      }
      setOpen(null);
    };
    document.addEventListener('keydown', close);
    document.addEventListener('mousedown', close);
    return () => {
      document.removeEventListener('keydown', close);
      document.removeEventListener('mousedown', close);
    };
  }, [open]);

  const current = universes.find((universe) => universe.slug === open);
  return (
    <nav
      ref={root}
      aria-label="Pages"
      className="relative hidden border-b border-line pt-2 lg:block"
    >
      <ul className="mx-auto flex max-w-5xl flex-wrap justify-center gap-x-1 px-2">
        {universes.map((universe) => {
          const href = `/univers/${universe.slug}`;
          const active = isActive(pathname, href);
          const expanded = open === universe.slug;
          return (
            <li key={universe.slug} className="flex items-center">
              <Link
                prefetch={false}
                href={href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  TAB,
                  'pr-1 font-semibold xl:pl-5',
                  active ? 'text-brand-navy' : 'text-brand-navy/80',
                )}
              >
                {universe.name}
                {active && (
                  <span
                    aria-hidden="true"
                    data-testid="active-tab"
                    className="absolute inset-x-3 bottom-0 h-[3px] rounded-full bg-gradient-brand"
                  />
                )}
              </Link>
              <button
                type="button"
                aria-expanded={expanded}
                aria-controls="univers-panneau"
                aria-label={`Familles de l’univers ${universe.name}`}
                onClick={() => setOpen(expanded ? null : universe.slug)}
                className="inline-flex size-11 items-center justify-center rounded-ui text-brand-navy hover:opacity-80 focus-visible:ring-2 focus-visible:ring-brand-teal"
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    'transition-transform duration-150 motion-reduce:transition-none',
                    expanded ? '-rotate-90' : 'rotate-90',
                  )}
                >
                  <Icon name="next" />
                </span>
              </button>
            </li>
          );
        })}
        {SITE_TABS.map(({ href, label }) => {
          const active = isActive(pathname, href);
          return (
            <li key={href}>
              <Link
                prefetch={false}
                href={href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  TAB,
                  active ? 'font-semibold text-brand-navy' : 'text-stock-order',
                )}
              >
                {label}
                {/* L'orange est réservé aux promos. */}
                {active && (
                  <span
                    aria-hidden="true"
                    data-testid="active-tab"
                    className="absolute inset-x-3 bottom-0 h-[3px] rounded-full bg-gradient-brand"
                  />
                )}
              </Link>
            </li>
          );
        })}
      </ul>
      {current && (
        <div
          id="univers-panneau"
          role="region"
          aria-label={`Familles ${current.name}`}
          className="absolute inset-x-0 top-full z-30 border-b border-line bg-white shadow-md"
        >
          <div className="mx-auto grid max-w-5xl grid-cols-3 gap-x-6 gap-y-1 px-4 py-4">
            {current.families.map((family) => (
              <div key={family.slug}>
                <Link
                  prefetch={false}
                  href={`/categorie/${family.slug}`}
                  className="flex min-h-11 items-center rounded-ui font-semibold text-brand-navy hover:opacity-80 focus-visible:ring-2 focus-visible:ring-brand-teal"
                >
                  {family.name}
                </Link>
                {family.children.map((child) => (
                  <Link
                    key={child.slug}
                    prefetch={false}
                    href={`/categorie/${child.slug}`}
                    className="flex min-h-11 items-center rounded-ui pl-3 text-sm text-stock-order hover:text-brand-navy focus-visible:ring-2 focus-visible:ring-brand-teal"
                  >
                    {child.name}
                  </Link>
                ))}
              </div>
            ))}
            {current.techniques.length > 0 && (
              <div>
                <p className="flex min-h-11 items-center font-display text-brand-teal">
                  Techniques
                </p>
                {current.techniques.map((technique) => (
                  <Link
                    key={technique.slug}
                    prefetch={false}
                    href={`/categorie/${technique.slug}`}
                    className="flex min-h-11 items-center rounded-ui pl-3 text-sm text-stock-order hover:text-brand-navy focus-visible:ring-2 focus-visible:ring-brand-teal"
                  >
                    {technique.name}
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </nav>
  );
}
