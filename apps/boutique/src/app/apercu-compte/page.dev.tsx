import type { Metadata } from 'next';
import { Breadcrumb } from '../../components/catalogue/Breadcrumb';
import { SectionHeader } from '../../components/catalogue/SectionHeader';
import type { ProductImage } from '../../components/catalogue/types';
import { LoginRequired } from '../../components/compte/LoginRequired';
import type { WishlistItem } from '../../components/compte/types';
import {
  AccountMenuDemo,
  AddressDemo,
  LoginDemo,
  OtpInputErrorDemo,
  ProfileFormDemo,
  RegisterDemo,
  RestockDemo,
  VerifyCodeDemo,
  WishlistButtonDemo,
  WishlistDemo,
} from './demo-client';

export const metadata: Metadata = {
  title: 'Aperçu de l’espace client',
  description:
    'Page de développement, réservée à la vérification des composants du sprint 4.',
  robots: { index: false, follow: false },
};

/** Visuel d’exemple en data URI : aucune image ne vient d’Internet. */
function demoImage(
  label: string,
  background: string,
  foreground: string,
): ProductImage {
  const svg = (size: number) =>
    `data:image/svg+xml,${encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 400 400"><rect width="400" height="400" fill="${background}"/><circle cx="200" cy="200" r="130" fill="${foreground}"/><text x="200" y="212" font-family="sans-serif" font-size="30" text-anchor="middle" fill="white">${label}</text></svg>`,
    )}`;

  return {
    urls: { '400': svg(400), '800': svg(800), '1600': svg(1600) },
    alt: `Visuel d’exemple : ${label}`,
    width: 800,
    height: 800,
  };
}

const CANNE = demoImage('Canne', 'navy', 'teal');
const MOULINET = demoImage('Moulinet', 'teal', 'cadetblue');
const LEURRE = demoImage('Leurre', 'steelblue', 'darkcyan');

const WISHLIST: WishlistItem[] = [
  {
    id: 'envie-1',
    addedAt: '2026-12-01T09:00:00Z',
    href: '/produits/canne-horizon',
    name: 'Canne surfcasting Horizon 4,20 m',
    brand: 'Démo Horizon',
    image: CANNE,
    price: '189.900',
    compareAtPrice: '219.000',
    stockStatus: 'IN_STOCK',
  },
  {
    id: 'envie-2',
    addedAt: '2026-11-28T14:00:00Z',
    href: '/produits/moulinet-demo-6000',
    name: 'Moulinet mer Démo 6000',
    brand: 'Démo Horizon',
    image: MOULINET,
    price: '249.900',
    stockStatus: 'LOW_STOCK',
  },
  {
    id: 'envie-3',
    addedAt: '2026-11-20T08:30:00Z',
    href: '/produits/leurre-nageur',
    name: 'Leurre poisson nageur, plusieurs tailles',
    brand: 'Démo Leurre',
    image: LEURRE,
    price: '18.900',
    stockStatus: 'OUT_OF_STOCK',
  },
];

// Page de vérification, absente du build de production (voir next.config.ts).
export default function Page() {
  return (
    <div className="space-y-10">
      <Breadcrumb
        items={[{ label: 'Accueil', href: '/' }, { label: 'Aperçu compte' }]}
      />

      <div className="space-y-2">
        <h1 className="font-display text-title font-semibold text-brand-navy">
          Aperçu de l’espace client
        </h1>
        <p className="text-stock-order">
          Données d’exemple, page réservée au développement.
        </p>
      </div>

      <section className="space-y-4">
        <SectionHeader title="Inscription et connexion" />
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="max-w-md space-y-2">
            <h3 className="text-sm font-semibold text-ink">
              Inscription (bouton « Création… » visible pendant 0,9 s)
            </h3>
            <RegisterDemo />
          </div>
          <div className="max-w-md space-y-2">
            <h3 className="text-sm font-semibold text-ink">
              Connexion refusée par le serveur
            </h3>
            <LoginDemo />
          </div>
        </div>
      </section>

      <section className="space-y-4">
        <SectionHeader title="Code de confirmation" />
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="max-w-md space-y-2">
            <h3 className="text-sm font-semibold text-ink">
              Champ unique, erreur sous le champ
            </h3>
            <div className="rounded-ui border border-line bg-white p-4">
              <OtpInputErrorDemo />
            </div>
          </div>
          <div className="max-w-md space-y-2">
            <h3 className="text-sm font-semibold text-ink">
              Étape complète (code 123456)
            </h3>
            <VerifyCodeDemo />
          </div>
        </div>
      </section>

      <section className="space-y-4">
        <SectionHeader title="Menu du compte" />
        <div className="max-w-sm">
          <AccountMenuDemo />
        </div>
      </section>

      <section className="space-y-4">
        <SectionHeader title="Mes informations" />
        <div className="max-w-xl">
          <ProfileFormDemo />
        </div>
      </section>

      <section className="space-y-4">
        <SectionHeader title="Mes adresses" />
        <p className="text-sm text-stock-order">
          Saisissez « erreur » comme ville pour afficher le refus du serveur.
        </p>
        <div className="max-w-xl">
          <AddressDemo />
        </div>
      </section>

      <section className="space-y-4">
        <SectionHeader title="Liste d’envies" />
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-3 rounded-ui border border-line bg-white p-4">
            <WishlistButtonDemo />
            <span className="text-sm text-stock-order">
              État désactivé pendant l’appel simulé de 0,5 s.
            </span>
          </div>
          <WishlistDemo initial={WISHLIST} />
        </div>
      </section>

      <section className="space-y-4">
        <SectionHeader title="Alerte de réapprovisionnement" />
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-ink">Inscription réussie</h3>
            <RestockDemo />
          </div>
          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-ink">
              Refus du serveur
            </h3>
            <RestockDemo failing />
          </div>
        </div>
      </section>

      <section className="space-y-4">
        <SectionHeader title="Connexion requise" />
        <LoginRequired nextHref="/compte/commandes" />
      </section>
    </div>
  );
}
