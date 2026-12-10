import type { Metadata } from 'next';
import { ForgotPasswordClient } from './forgot-password-client';
import { pageMetadata } from '../../lib/seo';

export const metadata: Metadata = pageMetadata({
  title: 'Mot de passe oublié',
  description: 'Réinitialiser le mot de passe de son compte La Sirène.',
  path: '/mot-de-passe-oublie',
  noindex: true,
});

export default function Page() {
  return (
    <div className="mx-auto w-full max-w-md space-y-6">
      <h1 className="font-display text-title font-semibold text-brand-navy">
        Mot de passe oublié
      </h1>
      <ForgotPasswordClient />
    </div>
  );
}
