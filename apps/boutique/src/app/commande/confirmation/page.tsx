import type { Metadata } from 'next';
import { pageMetadata } from '../../../lib/seo';
import { ConfirmationContent } from './confirmation-content';

export const metadata: Metadata = pageMetadata({
  title: 'Commande enregistrée',
  description: 'Confirmation de votre commande.',
  path: '/commande/confirmation',
  noindex: true,
});

export default function Page() {
  return (
    <div className="space-y-6">
      <h1 className="sr-only">Commande enregistrée</h1>
      <ConfirmationContent />
    </div>
  );
}
