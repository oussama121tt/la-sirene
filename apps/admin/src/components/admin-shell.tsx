'use client';

// Navigation de l'admin : menu latéral sur ordinateur, tiroir sur mobile.
import { Button } from '@la-sirene/ui/button';
import { cn } from '@la-sirene/ui/cn';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { DATA_CHANGED } from '../lib/api';
import { ordersApi } from '../lib/commandes/api';
import { useTrackNavigation } from '../lib/nav-history';
import { useAdmin, type Admin } from './auth-gate';
import { Logo } from './logo';
import { NotificationBell } from './notification-bell';

interface Entry {
  href: string;
  label: string;
  /** Absent : visible par tous. L'API contrôle les droits de toute façon. */
  roles?: Admin['role'][];
  /** « Commandes » seulement : nombre de commandes en attente. */
  badge?: boolean;
}

// Ajouter ici les prochaines entrées.
const ENTRIES: Entry[] = [
  { href: '/tableau-de-bord', label: 'Tableau de bord' },
  { href: '/produits', label: 'Produits' },
  { href: '/commandes', label: 'Commandes', badge: true },
  { href: '/codes-promo', label: 'Codes promo' },
  { href: '/avis', label: 'Avis' },
  { href: '/stock', label: 'Stock' },
  { href: '/univers', label: 'Univers' },
  { href: '/categories', label: 'Catégories' },
  { href: '/marques', label: 'Marques' },
  { href: '/import-export', label: 'Import / Export' },
  // Réservé à l'administrateur : numéro, textes, livraison, alertes.
  { href: '/reglages', label: 'Réglages', roles: ['ADMIN'] },
  { href: '/taches-en-echec', label: 'Tâches en échec', roles: ['ADMIN'] },
];

/** Nombre de commandes « En attente », relu après chaque écriture. */
function usePendingOrders(): number {
  const [count, setCount] = useState(0);
  const load = useCallback(() => {
    ordersApi
      .list({ search: '', status: 'PENDING', period: 'all', governorate: '' })
      .then((page) => setCount(page.total), () => undefined);
  }, []);
  useEffect(() => {
    load();
    window.addEventListener(DATA_CHANGED, load);
    return () => window.removeEventListener(DATA_CHANGED, load);
  }, [load]);
  return count;
}

function Navigation({ onNavigate }: { onNavigate?: () => void }) {
  const { role } = useAdmin();
  const pathname = usePathname();
  const pendingOrders = usePendingOrders();
  return (
    <nav aria-label="Menu principal">
      <ul className="space-y-1">
        {ENTRIES.filter((entry) => entry.roles?.includes(role) ?? true).map(
          ({ href, label, badge }) => {
            const active = pathname === href || pathname.startsWith(`${href}/`);
            return (
              <li key={href}>
                <Link
                  href={href}
                  onClick={onNavigate}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'relative flex min-h-11 items-center justify-between gap-2 rounded-ui pl-4 pr-3 text-brand-navy',
                    active ? 'bg-white font-bold' : 'font-semibold',
                  )}
                >
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-y-2 left-0 w-1 rounded-full bg-gradient-brand"
                    />
                  )}
                  {label}
                  {badge && pendingOrders > 0 && (
                    <span className="flex min-w-6 items-center justify-center rounded-full bg-gradient-brand px-1.5 py-0.5 text-xs font-bold text-white">
                      {pendingOrders}
                    </span>
                  )}
                </Link>
              </li>
            );
          },
        )}
      </ul>
    </nav>
  );
}

export function AdminShell({ children }: { children: ReactNode }) {
  useTrackNavigation();
  const drawer = useRef<HTMLDialogElement>(null);
  const close = () => drawer.current?.close();

  return (
    <>
      <header className="bg-gradient-brand-text text-white">
        <div className="flex items-center gap-2 px-2 py-2 lg:px-4">
          <button
            type="button"
            aria-label="Menu"
            aria-haspopup="dialog"
            onClick={() => drawer.current?.showModal()}
            className="flex size-11 items-center justify-center rounded-ui focus-visible:outline-white lg:hidden"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              className="size-6 stroke-current stroke-2"
            >
              <path d="M4 7h16M4 12h16M4 17h16" />
            </svg>
          </button>
          <Logo size={40} />
          <span className="min-w-0 flex-1 font-display text-xl font-semibold">
            Administration
          </span>
          <NotificationBell />
        </div>
      </header>

      <dialog
        ref={drawer}
        aria-label="Menu"
        className="m-0 h-dvh max-h-dvh w-72 max-w-[85vw] overflow-y-auto bg-surface p-4 text-ink backdrop:bg-ink/50 open:animate-slide-in-left"
      >
        <Button variant="secondary" onClick={close} className="mb-4">
          Fermer
        </Button>
        <Navigation onNavigate={close} />
      </dialog>

      <div className="lg:flex lg:gap-6 lg:px-4">
        <aside className="hidden w-56 shrink-0 py-6 lg:block">
          <Navigation />
        </aside>
        {/* Les écrans « larges » (tableau, deux colonnes) le signalent. */}
        <main className="mx-auto w-full max-w-2xl min-w-0 px-4 py-6 lg:has-[[data-wide]]:max-w-6xl lg:has-[[data-wide]]:px-0">
          {children}
        </main>
      </div>
    </>
  );
}
