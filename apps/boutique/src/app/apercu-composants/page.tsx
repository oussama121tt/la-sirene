import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Accordion } from '../../components/catalogue/Accordion';
import { Breadcrumb } from '../../components/catalogue/Breadcrumb';
import { EmptyState } from '../../components/catalogue/EmptyState';
import { HorizontalScroller } from '../../components/catalogue/HorizontalScroller';
import { ImageGallery } from '../../components/catalogue/ImageGallery';
import { Price } from '../../components/catalogue/Price';
import { ProductCard } from '../../components/catalogue/ProductCard';
import { ProductCardSkeleton } from '../../components/catalogue/ProductCardSkeleton';
import { ProductGrid } from '../../components/catalogue/ProductGrid';
import { SectionHeader } from '../../components/catalogue/SectionHeader';
import { SpecsTable } from '../../components/catalogue/SpecsTable';
import { StockStatusLabel } from '../../components/catalogue/StockStatusLabel';
import type {
  ProductCardData,
  ProductImage,
  StockStatus,
} from '../../components/catalogue/types';
import { FilterChipDemo, LoadMoreDemo, VariantDemo } from './demo-client';

export const metadata: Metadata = {
  title: 'Aperçu des composants',
  description: 'Page de développement, réservée à la vérification des composants.',
  robots: { index: false, follow: false },
};

/** Visuel d'exemple en data URI : aucune image ne vient d'Internet. */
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
const FILET = demoImage('Filet', 'darkslategray', 'lightslategray');

const STATUSES: StockStatus[] = [
  'IN_STOCK',
  'LOW_STOCK',
  'OUT_OF_STOCK',
  'INCOMING',
  'ON_ORDER',
];

const PRODUCTS: ProductCardData[] = [
  {
    href: '/produits/canne-surfcasting',
    name: 'Canne surfcasting Horizon 4,20 m',
    brand: 'Démo Horizon',
    image: CANNE,
    price: '189.900',
    stockStatus: 'IN_STOCK',
  },
  {
    href: '/produits/canne-promo',
    name: 'Canne télescopique Compact 3,60 m',
    brand: 'Démo Lagon',
    image: CANNE,
    price: '189.900',
    compareAtPrice: '219.000',
    stockStatus: 'IN_STOCK',
  },
  {
    href: '/produits/moulinet',
    name: 'Moulinet mer 6000',
    brand: 'Démo Horizon',
    image: MOULINET,
    price: '189.900',
    priceMax: '249.900',
    stockStatus: 'LOW_STOCK',
  },
  {
    href: '/produits/sans-image',
    name: 'Leurre souple sans visuel',
    price: '12.500',
    stockStatus: 'IN_STOCK',
  },
  {
    href: '/produits/rupture',
    name: 'Canne rupture de stock',
    brand: 'Démo Lagon',
    image: LEURRE,
    price: '99.000',
    stockStatus: 'OUT_OF_STOCK',
  },
  {
    href: '/produits/arrivage',
    name: 'Filet épuisette en arrivage',
    brand: 'Démo Filet',
    image: FILET,
    price: '45.000',
    stockStatus: 'INCOMING',
  },
  {
    href: '/produits/commande',
    name: 'Moulinet sur commande',
    image: MOULINET,
    price: '320.000',
    stockStatus: 'ON_ORDER',
  },
  {
    href: '/produits/promo-famille',
    name: 'Leurre poisson nageur, plusieurs tailles',
    brand: 'Démo Leurre',
    image: LEURRE,
    price: '18.900',
    priceMax: '24.900',
    compareAtPrice: '29.000',
    stockStatus: 'LOW_STOCK',
  },
  {
    href: '/produits/accessoire',
    name: 'Boîte de rangement pour hameçons',
    price: '8.000',
    stockStatus: 'IN_STOCK',
  },
  {
    href: '/produits/canne-mer',
    name: 'Canne mer renforcée 2,70 m',
    brand: 'Démo Horizon',
    image: CANNE,
    price: '259.000',
    compareAtPrice: '299.000',
    stockStatus: 'ON_ORDER',
  },
];

const GALLERY: ProductImage[] = [
  demoImage('Face', 'navy', 'teal'),
  demoImage('Profil', 'teal', 'cadetblue'),
  demoImage('Détail', 'steelblue', 'darkcyan'),
  demoImage('Accessoire', 'darkslategray', 'lightslategray'),
];

export default function Page() {
  // Page de vérification : jamais servie en production.
  if (process.env.NODE_ENV === 'production') {
    notFound();
  }

  return (
    <div className="space-y-10">
      <Breadcrumb
        items={[{ label: 'Accueil', href: '/' }, { label: 'Aperçu' }]}
      />

      <div className="space-y-2">
        <h1 className="font-display text-title font-semibold text-brand-navy">
          Aperçu des composants
        </h1>
        <p className="text-stock-order">
          Données d’exemple, page réservée au développement.
        </p>
      </div>

      <section className="space-y-4">
        <SectionHeader title="Grille de produits" href="/categories" />
        <ProductGrid>
          {PRODUCTS.map((product, index) => (
            <li key={product.href}>
              <ProductCard product={product} priority={index < 5} />
            </li>
          ))}
        </ProductGrid>
      </section>

      <section className="space-y-4">
        <SectionHeader title="Cartes en chargement" as="h2" />
        <ProductGrid>
          {[0, 1, 2, 3, 4].map((index) => (
            <li key={index}>
              <ProductCardSkeleton />
            </li>
          ))}
        </ProductGrid>
      </section>

      <section className="space-y-4">
        <SectionHeader title="Prix" as="h2" />
        <div className="space-y-2 rounded-ui border border-line bg-white p-4">
          <Price price="189.900" />
          <Price price="13204.800" size="sm" />
          <Price
            price="189.900"
            priceMax="249.900"
            compareAtPrice="219.000"
            size="lg"
          />
          <Price price="189.900" compareAtPrice="190.000" />
        </div>
      </section>

      <section className="space-y-4">
        <SectionHeader title="Disponibilités" as="h2" />
        <div className="grid gap-2 rounded-ui border border-line bg-white p-4 sm:grid-cols-2">
          {STATUSES.map((status) => (
            <StockStatusLabel key={status} status={status} />
          ))}
        </div>
      </section>

      <section className="space-y-4">
        <SectionHeader title="Sélection de variantes" as="h2" />
        <div className="rounded-ui border border-line bg-white p-4">
          <VariantDemo />
        </div>
      </section>

      <section className="space-y-4">
        <SectionHeader title="Galerie" as="h2" />
        <ImageGallery
          images={GALLERY}
          productName="Canne surfcasting Horizon 4,20 m"
          className="mx-auto max-w-xl"
        />
      </section>

      <section className="space-y-4">
        <SectionHeader title="Caractéristiques" as="h2" />
        <SpecsTable
          rows={[
            { label: 'Longueur', value: '4,20 m' },
            { label: 'Puissance', value: '80–120 g' },
            { label: 'Nombre d’anneaux', value: '7' },
            { label: 'Matière', value: 'Carbone' },
          ]}
        />
      </section>

      <section className="space-y-4">
        <SectionHeader title="Défilement horizontal" as="h2" />
        <HorizontalScroller
          title="Nouveautés"
          href="/categories"
          ariaLabel="Nouveautés du catalogue"
        >
          {PRODUCTS.slice(0, 5).map((product) => (
            <li key={product.href}>
              <ProductCard product={product} />
            </li>
          ))}
        </HorizontalScroller>
      </section>

      <section className="space-y-4">
        <SectionHeader title="Questions fréquentes" as="h2" />
        <Accordion
          items={[
            {
              id: 'question-1',
              title: 'Livrez-vous partout en Tunisie ?',
              content: <p>Oui, la livraison couvre toute la Tunisie.</p>,
              defaultOpen: true,
            },
            {
              id: 'question-2',
              title: 'Comment se passe le paiement ?',
              content: <p>Le paiement se fait à la livraison, en espèces.</p>,
            },
          ]}
        />
      </section>

      <section className="space-y-4">
        <SectionHeader title="Filtres actifs" as="h2" />
        <FilterChipDemo />
      </section>

      <section className="space-y-4">
        <SectionHeader title="Pagination" as="h2" />
        <LoadMoreDemo />
      </section>

      <section className="space-y-4">
        <SectionHeader title="État vide" as="h2" />
        <EmptyState
          title="Aucun produit ne correspond"
          description="Essayez de retirer un filtre ou de changer de catégorie."
          action={{ label: 'Voir toutes les catégories', href: '/categories' }}
        />
      </section>
    </div>
  );
}
