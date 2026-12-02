import type { Metadata } from 'next';
import { Breadcrumb } from '../../components/catalogue/Breadcrumb';
import { pageMetadata } from '../../lib/seo';

export const metadata: Metadata = pageMetadata({
  title: 'À propos',
  description:
    'La Sirène, boutique de matériel de pêche en Tunisie : qui nous sommes et ce que nous proposons.',
  path: '/a-propos',
});

export default function Page() {
  return (
    <div className="mx-auto w-full max-w-2xl space-y-8">
      <Breadcrumb
        items={[{ label: 'Accueil', href: '/' }, { label: 'À propos' }]}
      />

      <h1 className="font-display text-title font-semibold text-brand-navy">
        À propos
      </h1>

      <p>
        La Sirène est une boutique de matériel de pêche en Tunisie : cannes,
        moulinets, lignes, hameçons et accessoires pour la mer comme pour l’eau
        douce.
      </p>

      <p>
        Notre objectif est simple : proposer du matériel fiable, expliquer
        clairement chaque produit et livrer partout en Tunisie, avec le paiement
        à la livraison.
      </p>

      <p className="rounded-ui border border-line bg-white p-4">
        [À COMPLÉTER] Histoire de la boutique, équipe et engagement.
      </p>
    </div>
  );
}
