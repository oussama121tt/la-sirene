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
    <main className="mx-auto max-w-md px-4 py-8">
      <h1 className="font-display text-title font-semibold text-brand-navy">
        Compte
      </h1>
      <div className="mt-6">
        <CompteClient />
      </div>
    </main>
  );
}
