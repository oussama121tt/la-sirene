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
    <main className="mx-auto max-w-md px-4 py-8">
      <h1 className="font-display text-title font-semibold text-brand-navy">
        Mes informations
      </h1>
      <div className="mt-6">
        <InformationsClient />
      </div>
    </main>
  );
}
