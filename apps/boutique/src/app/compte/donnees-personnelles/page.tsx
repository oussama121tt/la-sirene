import type { Metadata } from 'next';
import { pageMetadata } from '../../../lib/seo';

export const metadata: Metadata = pageMetadata({
  title: 'Données personnelles',
  description: 'Les données personnelles associées à votre compte.',
  path: '/compte/donnees-personnelles',
  noindex: true,
});

export default function Page() {
  return (
    <div className="mx-auto w-full max-w-md space-y-6">
      <h1 className="font-display text-title font-semibold text-brand-navy">
        Données personnelles
      </h1>
      <div className="space-y-4 rounded-ui border border-line bg-white p-4 text-sm text-ink">
        <p>
          Nous conservons votre nom, votre adresse e-mail, votre téléphone
          (facultatif), vos adresses de livraison et l’historique de vos
          commandes, pour le fonctionnement de votre compte et le suivi de
          vos commandes.
        </p>
        <p>
          Vous pouvez à tout moment corriger ces informations depuis « Mes
          informations » et « Mes adresses », ou supprimer votre compte
          depuis « Mes informations ». La suppression conserve les
          commandes déjà passées, sans vos coordonnées (anonymisées), pour
          des raisons de comptabilité.
        </p>
        <p>
          Ces données ne sont jamais transmises à un tiers à des fins
          commerciales.
        </p>
      </div>
    </div>
  );
}
