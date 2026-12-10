import type { Metadata } from 'next';
import { ConnexionClient } from './connexion-client';
import { pageMetadata } from '../../../lib/seo';

export const metadata: Metadata = pageMetadata({
  title: 'Connexion',
  description: 'Connectez-vous avec votre numéro de téléphone.',
  path: '/compte/connexion',
  noindex: true,
});

export default function Page() {
  return (
    <main className="mx-auto max-w-md px-4 py-8">
      <h1 className="font-display text-title font-semibold text-brand-navy">
        Connexion
      </h1>
      <p className="mt-1 text-sm text-stock-order">
        Un code vous est envoyé par SMS, sans mot de passe.
      </p>
      <div className="mt-6">
        <ConnexionClient />
      </div>
    </main>
  );
}
