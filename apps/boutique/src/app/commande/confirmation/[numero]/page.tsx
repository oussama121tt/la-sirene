import type { Metadata } from 'next';
import { pageMetadata } from '../../../../lib/seo';
import { ConfirmationContent } from './confirmation-content';

export const metadata: Metadata = pageMetadata({
  title: 'Commande enregistrée',
  description: 'Confirmation de votre commande.',
  path: '/commande/confirmation/[numero]',
  noindex: true,
});

export default async function Page({
  params,
}: {
  params: Promise<{ numero: string }>;
}) {
  const { numero } = await params;
  return (
    <div className="space-y-6">
      <h1 className="sr-only">Commande enregistrée</h1>
      <ConfirmationContent numero={numero} />
    </div>
  );
}
