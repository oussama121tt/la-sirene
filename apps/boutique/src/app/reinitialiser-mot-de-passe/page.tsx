import type { Metadata } from 'next';
import { Suspense } from 'react';
import { ResetPasswordClient } from './reset-password-client';
import { pageMetadata } from '../../lib/seo';

export const metadata: Metadata = pageMetadata({
  title: 'Réinitialiser le mot de passe',
  description: 'Choisir un nouveau mot de passe pour son compte La Sirène.',
  path: '/reinitialiser-mot-de-passe',
  noindex: true,
});

export default function Page() {
  return (
    <div className="mx-auto w-full max-w-md space-y-6">
      <h1 className="font-display text-title font-semibold text-brand-navy">
        Nouveau mot de passe
      </h1>
      <Suspense>
        <ResetPasswordClient />
      </Suspense>
    </div>
  );
}
