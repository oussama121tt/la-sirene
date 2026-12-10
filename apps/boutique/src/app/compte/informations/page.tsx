import type { Metadata } from 'next';
import { InformationsClient } from './informations-client';
import { pageMetadata } from '../../../lib/seo';

export const metadata: Metadata = pageMetadata({
  title: 'Mes informations',
  description: 'Vos informations personnelles.',
  path: '/compte/informations',
  noindex: true,
});

export default function Page() {
  return (
    <div className="mx-auto max-w-md">
      {/* ProfileForm affiche déjà un titre visible identique (h2). */}
      <h1 className="sr-only">Mes informations</h1>
      <InformationsClient />
    </div>
  );
}
