'use client';

import { cn } from '@la-sirene/ui/cn';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useCart } from './cart-provider';
import { CartBadge } from './commande/CartBadge';
import { isActive, NAV_ITEMS } from '../lib/navigation';

/** Barre fixe en bas, masquée à partir de 1024 px. */
export function BottomNav() {
  const pathname = usePathname();
  const { count } = useCart();
  return (
    <nav
      aria-label="Navigation principale"
      className="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-white pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] lg:hidden"
    >
      <ul className="grid grid-cols-4">
        {NAV_ITEMS.map(({ href, label, icon }) => {
          const active = isActive(pathname, href);
          return (
            <li key={href}>
              <Link
                prefetch={false}
                href={href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'relative flex min-h-14 flex-col items-center justify-center gap-1 text-xs',
                  active ? 'font-bold text-brand-navy' : 'text-stock-order',
                )}
              >
                {/* L'orange est réservé aux promos. */}
                {active && (
                  <span
                    aria-hidden="true"
                    data-testid="active-bar"
                    className="absolute inset-x-3 top-0 h-1 rounded-full bg-gradient-brand"
                  />
                )}
                <span className="relative">
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 24 24"
                    className="size-6 fill-none stroke-current stroke-2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d={icon} />
                  </svg>
                  {href === '/panier' && (
                    <CartBadge
                      count={count}
                      label={`${count} article${count > 1 ? 's' : ''} dans le panier`}
                      className="absolute -top-1 -right-2"
                    />
                  )}
                </span>
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
