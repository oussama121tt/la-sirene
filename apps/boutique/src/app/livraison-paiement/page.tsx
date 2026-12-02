import type { Metadata } from 'next';
import {
  Accordion,
  type AccordionItem,
} from '../../components/catalogue/Accordion';
import { Breadcrumb } from '../../components/catalogue/Breadcrumb';
import { SpecsTable } from '../../components/catalogue/SpecsTable';
import { PlainText } from '../../components/plain-text';
import { formatPrice } from '../../lib/price';
import { getShop } from '../../lib/shop-data';
import { pageMetadata } from '../../lib/seo';

export const metadata: Metadata = pageMetadata({
  title: 'Livraison et paiement',
  description:
    'Zones, délais et frais de livraison chez La Sirène, et paiement à la livraison en espèces.',
  path: '/livraison-paiement',
});

export default async function Page() {
  const { deliveryTimes, returnsPolicy, shipping } = await getShop();
  const governorates = Object.entries(shipping.perGovernorate);

  // Chaque ligne n'existe que si l'administrateur l'a renseignée.
  const fees = [
    ...(shipping.defaultFee ? [formatPrice(shipping.defaultFee)] : []),
    ...(shipping.freeAbove
      ? [`gratuite à partir de ${formatPrice(shipping.freeAbove)}`]
      : []),
  ].join(', ');
  const rows = [
    { label: 'Zones livrées', value: 'Toute la Tunisie' },
    ...(fees ? [{ label: 'Frais', value: fees }] : []),
  ];

  const delivery: AccordionItem[] = [
    ...(deliveryTimes
      ? [
          {
            id: 'delais',
            title: 'Quels sont les délais de livraison ?',
            content: <PlainText text={deliveryTimes} />,
          },
        ]
      : []),
    ...(governorates.length
      ? [
          {
            id: 'frais-gouvernorats',
            title: 'Frais par gouvernorat',
            content: (
              <SpecsTable
                rows={governorates.map(([name, fee]) => ({
                  label: name,
                  value: formatPrice(fee),
                }))}
              />
            ),
          },
        ]
      : []),
  ];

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
        <SpecsTable rows={rows} />
        {delivery.length > 0 && <Accordion items={delivery} />}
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

      {returnsPolicy && (
        <section className="space-y-4">
          <h2 className="text-heading font-semibold text-brand-navy">
            Retours et échanges
          </h2>
          <PlainText text={returnsPolicy} />
        </section>
      )}
    </div>
  );
}
