import type { Metadata } from 'next';
import { CommandesClient } from './commandes-client';
import { pageMetadata } from '../../../lib/seo';

export const metadata: Metadata = pageMetadata({
  title: 'Mes commandes',
  description: 'L’historique de vos commandes.',
  path: '/compte/commandes',
  noindex: true,
});

export default function Page() {
  return (
    <main className="mx-auto max-w-md px-4 py-8">
      <h1 className="font-display text-title font-semibold text-brand-navy">
        Mes commandes
      </h1>
      <div className="mt-6">
        <CommandesClient />
      </div>
    </main>
  );
}
