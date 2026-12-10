import type { Metadata } from 'next';
import { AdressesClient } from './adresses-client';
import { pageMetadata } from '../../../lib/seo';

export const metadata: Metadata = pageMetadata({
  title: 'Mes adresses',
  description: 'Vos adresses de livraison enregistrées.',
  path: '/compte/adresses',
  noindex: true,
});

export default function Page() {
  return (
    <main className="mx-auto max-w-md px-4 py-8">
      <h1 className="font-display text-title font-semibold text-brand-navy">
        Mes adresses
      </h1>
      <div className="mt-6">
        <AdressesClient />
      </div>
    </main>
  );
}
