import { buttonVariants } from '@la-sirene/ui/button';
import type { Metadata } from 'next';
import { Breadcrumb } from '../../components/catalogue/Breadcrumb';
import { SpecsTable } from '../../components/catalogue/SpecsTable';
import { SHOP_PHONE } from '../../lib/shop';
import { pageMetadata } from '../../lib/seo';

export const metadata: Metadata = pageMetadata({
  title: 'Contact',
  description:
    'Téléphone, adresse et horaires pour joindre La Sirène, matériel de pêche en Tunisie.',
  path: '/contact',
});

export default function Page() {
  return (
    <div className="mx-auto w-full max-w-2xl space-y-8">
      <Breadcrumb
        items={[{ label: 'Accueil', href: '/' }, { label: 'Contact' }]}
      />

      <h1 className="font-display text-title font-semibold text-brand-navy">
        Contact
      </h1>

      <p>
        Une question sur un produit, une commande ou une livraison ? Le plus
        simple est de nous appeler.
      </p>

      <div className="space-y-3">
        <a
          href={`tel:${SHOP_PHONE}`}
          className={buttonVariants({
            size: 'lg',
            className: 'w-full sm:w-auto',
          })}
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            className="size-5 fill-none stroke-current stroke-2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M5 4h4l2 5-3 2a12 12 0 0 0 5 5l2-3 5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2Z" />
          </svg>
          Appeler
        </a>
        <p className="text-sm text-stock-order">Téléphone : {SHOP_PHONE}</p>
      </div>

      <section className="space-y-4">
        <h2 className="text-heading font-semibold text-brand-navy">
          Nous trouver
        </h2>
        <SpecsTable
          rows={[
            { label: 'Adresse', value: '[À COMPLÉTER]' },
            { label: 'Horaires', value: '[À COMPLÉTER]' },
          ]}
        />
      </section>

      {/* Marge à droite : la bulle du chat est fixée dans ce coin sur mobile. */}
      <p className="pr-20 sm:pr-0">
        Vous pouvez aussi poser vos questions à notre conseiller, en bas à
        droite.
      </p>
    </div>
  );
}
