import type { Metadata } from 'next';
import { DetailClient } from './detail-client';
import { pageMetadata } from '../../../../lib/seo';

export const metadata: Metadata = pageMetadata({
  title: 'Détail de la commande',
  description: 'Suivi et détail de votre commande.',
  path: '/compte/commandes/[numero]',
  noindex: true,
});

export default async function Page({
  params,
}: {
  params: Promise<{ numero: string }>;
}) {
  const { numero } = await params;
  return (
    <div className="mx-auto w-full max-w-md space-y-6">
      <h1 className="font-display text-title font-semibold text-brand-navy">
        Détail de la commande
      </h1>
      <DetailClient numero={numero} />
    </div>
  );
}
