'use client';

import { cn } from '@la-sirene/ui/cn';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { maskPhone } from '../../lib/compte/mask';
import type { CustomerProfile } from './types';

export interface AccountMenuProps {
  profile: CustomerProfile;
  activeHref?: string;
  onLogout: () => void;
  className?: string;
}

function Icon({ children }: { children: ReactNode }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="size-5 shrink-0"
    >
      {children}
    </svg>
  );
}

const LINKS = [
  {
    href: '/compte/commandes',
    label: 'Mes commandes',
    icon: (
      <Icon>
        <path d="M5 8h14l-1 12H6L5 8Z" />
        <path d="M9 8V6a3 3 0 0 1 6 0v2" />
      </Icon>
    ),
  },
  {
    href: '/compte/adresses',
    label: 'Mes adresses',
    icon: (
      <Icon>
        <path d="M12 21s7-5.5 7-11a7 7 0 1 0-14 0c0 5.5 7 11 7 11Z" />
        <circle cx="12" cy="10" r="2.5" />
      </Icon>
    ),
  },
  {
    href: '/compte/envies',
    label: 'Mes envies',
    icon: (
      <Icon>
        <path d="M12 20s-7-4.4-7-9.5A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 7 3.5C19 15.6 12 20 12 20Z" />
      </Icon>
    ),
  },
  {
    href: '/compte/informations',
    label: 'Mes informations',
    icon: (
      <Icon>
        <circle cx="12" cy="8" r="3.5" />
        <path d="M5 20a7 7 0 0 1 14 0" />
      </Icon>
    ),
  },
  {
    href: '/livraison-paiement',
    label: 'Livraison et paiement',
    icon: (
      <Icon>
        <path d="M3 7h11v9H3zM14 10h4l3 3v3h-7z" />
        <circle cx="7" cy="18" r="2" />
        <circle cx="18" cy="18" r="2" />
      </Icon>
    ),
  },
  {
    href: '/contact',
    label: 'Contact',
    icon: (
      <Icon>
        <path d="M4 5h16v14H4z" />
        <path d="m4 6 8 6 8-6" />
      </Icon>
    ),
  },
  {
    href: '/compte/donnees-personnelles',
    label: 'Données personnelles',
    icon: (
      <Icon>
        <rect x="4" y="4" width="16" height="16" rx="2" />
        <path d="M8 9h8M8 13h5" />
      </Icon>
    ),
  },
];

/** Sommaire de l'espace client, avec le numéro masqué. */
export function AccountMenu({
  profile,
  activeHref,
  onLogout,
  className,
}: AccountMenuProps) {
  const firstName = profile.fullName.trim().split(/\s+/)[0] ?? '';
  const greeting = firstName ? `Bonjour ${firstName}` : 'Bonjour';

  return (
    <div className={cn('space-y-4', className)}>
      <section className="rounded-ui border border-line bg-white p-4">
        <h2 className="font-display text-title font-semibold text-brand-navy">
          {greeting}
        </h2>
        <p className="mt-1 text-sm text-stock-order">
          {profile.phone ? maskPhone(profile.phone) : profile.email}
        </p>
      </section>

      <nav aria-label="Espace client">
        <ul className="divide-y divide-line overflow-hidden rounded-ui border border-line bg-white">
          {LINKS.map((link) => {
            const active = activeHref === link.href;
            return (
              <li key={link.href}>
                <Link
                  href={link.href}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'flex min-h-14 items-center gap-3 px-4 text-ink hover:bg-surface focus-visible:ring-2 focus-visible:ring-brand-teal focus-visible:-ring-inset',
                    active && 'font-semibold text-brand-navy',
                  )}
                >
                  <span className="text-brand-teal">{link.icon}</span>
                  <span className="min-w-0 flex-1">{link.label}</span>
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="size-4 shrink-0 text-stock-order"
                  >
                    <path d="m9 6 6 6-6 6" />
                  </svg>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <button
        type="button"
        onClick={onLogout}
        className="inline-flex min-h-12 w-full items-center justify-center rounded-ui border border-brand-orange-dark px-4 font-semibold text-brand-orange-dark transition-[transform,opacity] hover:opacity-80 active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-brand-orange-dark"
      >
        Se déconnecter
      </button>
    </div>
  );
}
