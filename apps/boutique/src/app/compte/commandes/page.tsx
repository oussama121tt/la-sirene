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
    <div className="mx-auto max-w-md space-y-6">
      <h1 className="font-display text-title font-semibold text-brand-navy">
        Mes commandes
      </h1>
      <CommandesClient />
    </div>
  );
}
