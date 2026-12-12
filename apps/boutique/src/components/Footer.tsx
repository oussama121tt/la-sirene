import { cn } from '@la-sirene/ui/cn';
import Link from 'next/link';
import { phoneDisplay, phoneHref } from '../lib/shop';
import type { SocialData } from '../lib/api/types';
import { Logo } from './logo';
import { SocialLinks } from './social-links';

export interface FooterProps {
  /** Les réglages saisis par l'administrateur : un champ vide n'est pas affiché. */
  shop?: {
    name: string;
    phone: string | null;
    address?: string | null;
    hours?: string | null;
    social?: SocialData;
  };
  className?: string;
}

const FOOTER_LINKS = [
  { href: '/', label: 'Accueil' },
  { href: '/categories', label: 'Catégories' },
  { href: '/livraison-paiement', label: 'Livraison et paiement' },
  { href: '/contact', label: 'Contact' },
  { href: '/a-propos', label: 'À propos' },
  { href: '/cgv', label: 'Conditions de vente' },
  { href: '/mentions-legales', label: 'Mentions légales' },
  { href: '/confidentialite', label: 'Confidentialité' },
  { href: '/cookies', label: 'Cookies' },
];

/** Pied de page de la boutique, avec la marge de la barre du bas sur téléphone. */
export function Footer({
  shop = { name: 'La Sirène', phone: null },
  className,
}: FooterProps) {
  const year = new Date().getFullYear();

  return (
    <footer className={cn('bg-brand-navy text-white', className)}>
      <div aria-hidden="true" className="h-[3px] bg-gradient-brand" />

      <div className="px-safe mx-auto w-full max-w-5xl pt-8 pb-[calc(6rem+env(safe-area-inset-bottom))] lg:pb-8">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-3">
            <Link
              prefetch={false}
              href="/"
              className="inline-flex min-h-11 items-center rounded-ui bg-white px-3 py-1 focus-visible:outline-white"
            >
              <Logo />
            </Link>
            <p className="max-w-xs text-sm text-white/90">
              Livraison partout en Tunisie · Paiement à la livraison
            </p>
            <SocialLinks social={shop.social} tone="light" />
          </div>

          <nav aria-label="Liens du pied de page">
            <ul className="grid grid-cols-2 gap-x-6 sm:grid-cols-1">
              {FOOTER_LINKS.map(({ href, label }) => (
                <li key={href}>
                  <Link
                    prefetch={false}
                    href={href}
                    className="inline-flex min-h-11 items-center text-sm font-semibold text-white hover:opacity-80 focus-visible:outline-white"
                  >
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          {(shop.phone || shop.address || shop.hours) && (
            <div className="space-y-2">
              <p className="text-sm font-semibold">Une question ?</p>
              {shop.phone && (
                <a
                  href={phoneHref(shop.phone)}
                  className="inline-flex min-h-11 items-center gap-2 rounded-ui text-base font-semibold text-white hover:opacity-80 focus-visible:outline-white"
                >
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 24 24"
                    className="size-5 fill-none stroke-current stroke-2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M5 4h4l2 5-3 2a12 12 0 0 0 5 5l2-3 5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2Z" />
                  </svg>
                  {phoneDisplay(shop.phone)}
                </a>
              )}
              {shop.address && (
                <p className="max-w-xs text-sm whitespace-pre-line text-white/90">
                  {shop.address}
                </p>
              )}
              {shop.hours && (
                <p className="max-w-xs text-sm whitespace-pre-line text-white/90">
                  {shop.hours}
                </p>
              )}
            </div>
          )}
        </div>

        <p className="mt-6 border-t border-white/20 pt-4 text-sm text-white/80">
          © {year} {shop.name}
        </p>
      </div>
    </footer>
  );
}
