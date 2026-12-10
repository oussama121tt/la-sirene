import type { Metadata } from 'next';
import { CompteClient } from './compte-client';
import { pageMetadata } from '../../lib/seo';

export const metadata: Metadata = pageMetadata({
  title: 'Compte',
  description: 'Votre compte La Sirène.',
  path: '/compte',
  noindex: true,
});

export default function Page() {
  return (
    <div className="mx-auto max-w-md">
      {/* AccountMenu affiche déjà un titre visible (« Bonjour … »). */}
      <h1 className="sr-only">Compte</h1>
      <CompteClient />
    </div>
  );
}
