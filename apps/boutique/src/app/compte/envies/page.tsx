import type { Metadata } from 'next';
import { EnviesClient } from './envies-client';
import { pageMetadata } from '../../../lib/seo';

export const metadata: Metadata = pageMetadata({
  title: 'Mes envies',
  description: 'Les produits enregistrés dans votre liste d’envies.',
  path: '/compte/envies',
  noindex: true,
});

export default function Page() {
  return (
    <div className="mx-auto w-full max-w-5xl space-y-6">
      <h1 className="font-display text-title font-semibold text-brand-navy">
        Mes envies
      </h1>
      <EnviesClient />
    </div>
  );
}
