import type { Metadata } from 'next';
import { Breadcrumb } from '../../../components/catalogue/Breadcrumb';
import { pageMetadata } from '../../../lib/seo';
import { RecapitulatifContent } from './recapitulatif-content';

export const metadata: Metadata = pageMetadata({
  title: 'Récapitulatif',
  description: 'Vérifiez votre commande avant de la valider.',
  path: '/commande/recapitulatif',
  noindex: true,
});

export default function Page() {
  return (
    <div className="space-y-6">
      <Breadcrumb
        items={[
          { label: 'Accueil', href: '/' },
          { label: 'Panier', href: '/panier' },
          { label: 'Livraison', href: '/commande/livraison' },
          { label: 'Récapitulatif' },
        ]}
      />
      <h1 className="font-display text-title font-semibold text-brand-navy">
        Récapitulatif
      </h1>
      <RecapitulatifContent />
    </div>
  );
}
