import type { Metadata } from 'next';
import { Suspense } from 'react';
import { InscriptionClient } from './inscription-client';
import { pageMetadata } from '../../lib/seo';

export const metadata: Metadata = pageMetadata({
  title: 'Inscription',
  description: 'Créer un compte La Sirène (facultatif pour commander).',
  path: '/inscription',
  noindex: true,
});

export default function Page() {
  return (
    <div className="mx-auto w-full max-w-md space-y-6">
      <h1 className="font-display text-title font-semibold text-brand-navy">
        Inscription
      </h1>
      <Suspense fallback={null}>
        <InscriptionClient />
      </Suspense>
    </div>
  );
}
