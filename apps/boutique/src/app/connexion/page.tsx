import type { Metadata } from 'next';
import Link from 'next/link';
import { ConnexionClient } from './connexion-client';
import { pageMetadata } from '../../lib/seo';

export const metadata: Metadata = pageMetadata({
  title: 'Connexion',
  description: 'Se connecter à son compte La Sirène.',
  path: '/connexion',
  noindex: true,
});

export default function Page() {
  return (
    <div className="mx-auto w-full max-w-md space-y-6">
      <h1 className="font-display text-title font-semibold text-brand-navy">
        Connexion
      </h1>
      <ConnexionClient />
      <p className="text-sm text-stock-order">
        Pas encore de compte ?{' '}
        <Link
          href="/inscription"
          className="font-semibold text-brand-teal underline"
        >
          Créer un compte
        </Link>
      </p>
    </div>
  );
}
