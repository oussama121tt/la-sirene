'use client';

import { cn } from '@la-sirene/ui/cn';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { isActive } from '../lib/navigation';

export const SITE_TABS = [
  { href: '/', label: 'Accueil' },
  { href: '/categories', label: 'Catégories' },
  { href: '/promos', label: 'Promos' },
  { href: '/livraison-paiement', label: 'Livraison et paiement' },
  { href: '/contact', label: 'Contact' },
  { href: '/a-propos', label: 'À propos' },
] as const;

/**
 * Onglets des pages, centrés sous la ligne de l'en-tête, à partir de 1024 px.
 * Sur téléphone et tablette, la barre du bas fait ce travail.
 */
export function SiteTabs() {
  const pathname = usePathname();
  return (
    <nav aria-label="Pages" className="hidden border-b border-line pt-2 lg:block">
      <ul className="mx-auto flex max-w-5xl justify-center gap-1 px-2">
        {SITE_TABS.map(({ href, label }) => {
          const active = isActive(pathname, href);
          return (
            <li key={href}>
              <Link
                prefetch={false}
                href={href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'relative flex min-h-11 items-center rounded-ui px-5 text-sm whitespace-nowrap transition-colors hover:text-brand-navy focus-visible:ring-2 focus-visible:ring-brand-teal focus-visible:-outline-offset-2',
                  active
                    ? 'font-semibold text-brand-navy'
                    : 'text-stock-order',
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
    </nav>
  );
}
