import type { Metadata } from 'next';
import { Breadcrumb } from '../../../components/catalogue/Breadcrumb';
import { pageMetadata } from '../../../lib/seo';
import { LivraisonContent } from './livraison-content';

export const metadata: Metadata = pageMetadata({
  title: 'Livraison',
  description: 'Adresse de livraison de votre commande.',
  path: '/commande/livraison',
  noindex: true,
});

export default function Page() {
  return (
    <div className="space-y-6">
      <Breadcrumb
        items={[
          { label: 'Accueil', href: '/' },
          { label: 'Panier', href: '/panier' },
          { label: 'Livraison' },
        ]}
      />
      <h1 className="font-display text-title font-semibold text-brand-navy">
        Livraison
      </h1>
      <LivraisonContent />
    </div>
  );
}
