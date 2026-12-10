import type { Metadata } from 'next';
import { Breadcrumb } from '../../components/catalogue/Breadcrumb';
import { pageMetadata } from '../../lib/seo';
import { PanierContent } from './panier-content';

export const metadata: Metadata = pageMetadata({
  title: 'Panier',
  description: 'Votre panier La Sirène.',
  path: '/panier',
  noindex: true,
});

export default function Page() {
  return (
    <div className="space-y-6">
      <Breadcrumb items={[{ label: 'Accueil', href: '/' }, { label: 'Panier' }]} />
      <h1 className="font-display text-title font-semibold text-brand-navy">
        Panier
      </h1>
      <PanierContent />
    </div>
  );
}
