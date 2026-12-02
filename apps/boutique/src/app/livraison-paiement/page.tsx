import type { Metadata } from 'next';
import { Accordion } from '../../components/catalogue/Accordion';
import { Breadcrumb } from '../../components/catalogue/Breadcrumb';
import { SpecsTable } from '../../components/catalogue/SpecsTable';
import { pageMetadata } from '../../lib/seo';

export const metadata: Metadata = pageMetadata({
  title: 'Livraison et paiement',
  description:
    'Zones, délais et frais de livraison chez La Sirène, et paiement à la livraison en espèces.',
  path: '/livraison-paiement',
});

export default function Page() {
  return (
    <div className="mx-auto w-full max-w-2xl space-y-8">
      <Breadcrumb
        items={[
          { label: 'Accueil', href: '/' },
          { label: 'Livraison et paiement' },
        ]}
      />

      <h1 className="font-display text-title font-semibold text-brand-navy">
        Livraison et paiement
      </h1>

      <section className="space-y-4">
        <h2 className="text-heading font-semibold text-brand-navy">
          Livraison
        </h2>
        <p>Nous livrons dans toute la Tunisie.</p>
        <SpecsTable
          rows={[
            { label: 'Zones livrées', value: 'Toute la Tunisie' },
            { label: 'Délais', value: '[À COMPLÉTER]' },
            { label: 'Frais', value: '[À COMPLÉTER]' },
          ]}
        />
        <Accordion
          items={[
            {
              id: 'delais',
              title: 'Quels sont les délais de livraison ?',
              content: <p>[À COMPLÉTER]</p>,
            },
          ]}
        />
      </section>

      <section className="space-y-4">
        <h2 className="text-heading font-semibold text-brand-navy">Paiement</h2>
        <p>Le paiement se fait à la livraison, en espèces.</p>
        <Accordion
          items={[
            {
              id: 'paiement',
              title: 'Comment payer ma commande ?',
              content: (
                <p>
                  À la livraison, en espèces, au moment de recevoir votre colis.
                </p>
              ),
            },
          ]}
        />
      </section>

      <section className="space-y-4">
        <h2 className="text-heading font-semibold text-brand-navy">
          Retours et échanges
        </h2>
        <p>[À COMPLÉTER]</p>
        <Accordion
          items={[
            {
              id: 'retours',
              title: 'Puis-je retourner un article ?',
              content: <p>[À COMPLÉTER]</p>,
            },
          ]}
        />
      </section>
    </div>
  );
}
