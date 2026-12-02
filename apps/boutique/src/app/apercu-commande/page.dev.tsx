import type { Metadata } from 'next';
import { Button } from '@la-sirene/ui/button';
import { Breadcrumb } from '../../components/catalogue/Breadcrumb';
import { ProductCard } from '../../components/catalogue/ProductCard';
import { SectionHeader } from '../../components/catalogue/SectionHeader';
import type { ProductImage } from '../../components/catalogue/types';
import { CartBadge } from '../../components/commande/CartBadge';
import { CartSummary } from '../../components/commande/CartSummary';
import { CheckoutSteps } from '../../components/commande/CheckoutSteps';
import { EmptyCart } from '../../components/commande/EmptyCart';
import { OrderConfirmation } from '../../components/commande/OrderConfirmation';
import { OrderRecap } from '../../components/commande/OrderRecap';
import { OrderStatusBadge } from '../../components/commande/OrderStatusBadge';
import { OrderSummaryCard } from '../../components/commande/OrderSummaryCard';
import { OrderTimeline } from '../../components/commande/OrderTimeline';
import { PaymentMethod } from '../../components/commande/PaymentMethod';
import type {
  CartLine,
  CartTotals,
  DeliveryAddress,
  OrderStatus,
  OrderStatusEvent,
  OrderSummary,
} from '../../components/commande/types';
import { ReviewCard } from '../../components/avis/ReviewCard';
import { formatRating } from '../../components/avis/rating';
import { ReviewSummary } from '../../components/avis/ReviewSummary';
import { StarRating } from '../../components/avis/StarRating';
import type { Review } from '../../components/avis/types';
import {
  AddToCartStates,
  AddedToCartDemo,
  CartLinesDemo,
  CouponDemo,
  DeliveryFormDemo,
  StarRatingInputDemo,
} from './demo-client';

export const metadata: Metadata = {
  title: 'Aperçu du panier et des commandes',
  description:
    'Page de développement, réservée à la vérification des composants du sprint 4.',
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

const LINES: CartLine[] = [
  {
    id: 'canne',
    productHref: '/produits/canne-horizon',
    name: 'Canne surfcasting Horizon 4,20 m',
    brand: 'Démo Horizon',
    variantLabel: 'Longueur 4,20 m',
    sku: 'CAN-HOR-420',
    image: CANNE,
    unitPrice: '189.900',
    compareAtPrice: '219.000',
    quantity: 1,
    maxQuantity: 5,
    stockStatus: 'IN_STOCK',
  },
  {
    id: 'moulinet',
    productHref: '/produits/moulinet-demo-6000',
    name: 'Moulinet mer Démo 6000',
    brand: 'Démo Horizon',
    variantLabel: 'Taille 6000',
    sku: 'MOU-MER-600',
    image: MOULINET,
    unitPrice: '249.900',
    quantity: 4,
    maxQuantity: 2,
    stockStatus: 'IN_STOCK',
  },
  {
    id: 'leurre',
    productHref: '/produits/leurre-nageur',
    name: 'Leurre poisson nageur, plusieurs tailles',
    brand: 'Démo Leurre',
    variantLabel: 'Taille 12 cm',
    sku: 'LEU-NAG-120',
    image: LEURRE,
    unitPrice: '18.900',
    quantity: 2,
    maxQuantity: 10,
    stockStatus: 'LOW_STOCK',
  },
  {
    id: 'filet',
    productHref: '/produits/filet-epuisette',
    name: 'Filet épuisette pliant',
    brand: 'Démo Filet',
    sku: 'FIL-EPU-001',
    image: FILET,
    unitPrice: '45.000',
    quantity: 1,
    maxQuantity: 0,
    stockStatus: 'OUT_OF_STOCK',
  },
];

const SUBTOTAL = '1272.300';

const TOTALS_WITHOUT_DELIVERY: CartTotals = {
  subtotal: SUBTOTAL,
  deliveryFee: null,
  total: SUBTOTAL,
};

const TOTALS_WITH_DISCOUNT: CartTotals = {
  subtotal: SUBTOTAL,
  discount: '100.000',
  couponCode: 'PROMO10',
  deliveryFee: '7.000',
  total: '1179.300',
};

const TOTALS_FREE_DELIVERY: CartTotals = {
  subtotal: SUBTOTAL,
  deliveryFee: '0.000',
  total: SUBTOTAL,
};

const ADDRESS: DeliveryAddress = {
  fullName: 'Amira Ben Salah',
  phone: '22345678',
  governorate: 'Tunis',
  city: 'La Marsa',
  address: '12 rue des Pêcheurs, près de la pharmacie',
  note: 'Sonner deux fois, immeuble au fond de la cour.',
};

const PREPARING_EVENTS: OrderStatusEvent[] = [
  { status: 'PENDING', at: '2026-12-01T09:00:00Z' },
  { status: 'CONFIRMED', at: '2026-12-01T10:15:00Z' },
  { status: 'PREPARING', at: '2026-12-02T08:30:00Z' },
];

const DELIVERED_EVENTS: OrderStatusEvent[] = [
  ...PREPARING_EVENTS,
  { status: 'SHIPPED', at: '2026-12-03T07:00:00Z' },
  { status: 'DELIVERED', at: '2026-12-04T12:00:00Z' },
];

const CANCELLED_EVENTS: OrderStatusEvent[] = [
  { status: 'PENDING', at: '2026-12-01T09:00:00Z' },
  { status: 'CONFIRMED', at: '2026-12-01T10:15:00Z' },
  {
    status: 'CANCELLED',
    at: '2026-12-02T15:00:00Z',
    note: 'Client injoignable après trois appels.',
  },
];

const STATUSES: OrderStatus[] = [
  'PENDING',
  'CONFIRMED',
  'PREPARING',
  'SHIPPED',
  'DELIVERED',
  'CANCELLED',
  'RETURNED',
];

const ORDERS: OrderSummary[] = [
  {
    href: '/compte/commandes/CMD-2026-0042',
    number: 'CMD-2026-0042',
    createdAt: '2026-12-02T09:00:00Z',
    status: 'PREPARING',
    itemCount: 3,
    total: '1179.300',
  },
  {
    href: '/compte/commandes/CMD-2026-0038',
    number: 'CMD-2026-0038',
    createdAt: '2026-11-21T16:40:00Z',
    status: 'DELIVERED',
    itemCount: 1,
    total: '249.900',
  },
];

const REVIEWS: Review[] = [
  {
    id: 'avis-1',
    authorName: 'Amira B.',
    rating: 5,
    title: 'Exactement ce que je cherchais',
    body: 'Canne légère et bien équilibrée.\nLivraison rapide à Tunis.',
    createdAt: '2026-12-02T09:00:00Z',
    verifiedPurchase: true,
  },
  {
    id: 'avis-2',
    authorName: 'Youssef T.',
    rating: 4,
    title: 'Bon rapport qualité-prix',
    body: 'Le moulinet freine bien. La bobine de rechange est un plus.',
    createdAt: '2026-11-25T14:30:00Z',
    verifiedPurchase: true,
  },
  {
    id: 'avis-3',
    authorName: 'Sami R.',
    rating: 3,
    title: null,
    body: 'Correct pour le prix.\n<b>À voir</b> avec le temps.',
    createdAt: '2026-11-18T08:10:00Z',
    verifiedPurchase: false,
  },
];

// Page de vérification, absente du build de production (voir next.config.ts).
export default function Page() {
  return (
    <div className="space-y-10">
      <Breadcrumb
        items={[{ label: 'Accueil', href: '/' }, { label: 'Aperçu commande' }]}
      />

      <div className="space-y-2">
        <h1 className="font-display text-title font-semibold text-brand-navy">
          Aperçu du panier, des commandes et des avis
        </h1>
        <p className="text-stock-order">
          Données d’exemple, page réservée au développement.
        </p>
      </div>

      <section className="space-y-4">
        <SectionHeader title="Lignes du panier" />
        <p className="text-sm text-stock-order">
          Une ligne dépasse le stock, une autre est en rupture.
        </p>
        <CartLinesDemo lines={LINES} />
      </section>

      <section className="space-y-4">
        <SectionHeader title="Récapitulatif des montants" />
        <div className="grid gap-4 lg:grid-cols-3">
          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-ink">
              Livraison non calculée
            </h3>
            <CartSummary totals={TOTALS_WITHOUT_DELIVERY} />
          </div>
          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-ink">
              Remise et livraison
            </h3>
            <CartSummary totals={TOTALS_WITH_DISCOUNT}>
              <Button fullWidth>Passer la commande</Button>
            </CartSummary>
          </div>
          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-ink">
              Livraison offerte
            </h3>
            <CartSummary totals={TOTALS_FREE_DELIVERY} />
          </div>
        </div>
      </section>

      <section className="space-y-4">
        <SectionHeader title="Code promo" />
        <div className="max-w-xl rounded-ui border border-line bg-white p-4">
          <CouponDemo />
        </div>
      </section>

      <section className="space-y-4">
        <SectionHeader title="Panier vide" />
        <EmptyCart />
      </section>

      <section className="space-y-4">
        <SectionHeader title="Pastille du panier" />
        <div className="flex flex-wrap items-center gap-6 rounded-ui border border-line bg-white p-4">
          <CartBadge count={3} label="Panier : 3 articles" />
          <CartBadge count={120} label="Panier : 120 articles" />
          <span className="text-sm text-stock-order">
            À zéro, la pastille n’est pas affichée.
          </span>
        </div>
      </section>

      <section className="space-y-4">
        <SectionHeader title="Ajouter au panier" />
        <AddToCartStates />
        <div className="max-w-sm">
          <AddedToCartDemo line={LINES[0]} />
        </div>
      </section>

      <section className="space-y-4">
        <SectionHeader title="Étapes de la commande" />
        <div className="grid gap-3 sm:grid-cols-3">
          {[1, 2, 3].map((step) => (
            <div
              key={step}
              className="rounded-ui border border-line bg-white p-4"
            >
              <CheckoutSteps current={step as 1 | 2 | 3} />
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-4">
        <SectionHeader title="Adresse de livraison" />
        <div className="max-w-xl rounded-ui border border-line bg-white p-4">
          <DeliveryFormDemo />
        </div>
      </section>

      <section className="space-y-4">
        <SectionHeader title="Paiement" />
        <div className="max-w-xl">
          <PaymentMethod />
        </div>
      </section>

      <section className="space-y-4">
        <SectionHeader title="Récapitulatif de commande" />
        <div className="max-w-xl">
          <OrderRecap
            lines={LINES.slice(0, 3)}
            address={ADDRESS}
            totals={TOTALS_WITH_DISCOUNT}
            editHref="/commande/livraison"
          />
        </div>
      </section>

      <section className="space-y-4">
        <SectionHeader title="Confirmation" />
        <OrderConfirmation
          orderNumber="CMD-2026-0042"
          phone="22345678"
          trackHref="/compte/commandes/CMD-2026-0042"
        />
      </section>

      <section className="space-y-4">
        <SectionHeader title="Statuts de commande" />
        <div className="grid gap-2 rounded-ui border border-line bg-white p-4 sm:grid-cols-2 lg:grid-cols-4">
          {STATUSES.map((status) => (
            <OrderStatusBadge key={status} status={status} />
          ))}
        </div>
      </section>

      <section className="space-y-4">
        <SectionHeader title="Suivi de commande" />
        <div className="grid gap-4 lg:grid-cols-3">
          {[
            { title: 'En préparation', events: PREPARING_EVENTS, current: 'PREPARING' },
            { title: 'Livrée', events: DELIVERED_EVENTS, current: 'DELIVERED' },
            { title: 'Annulée', events: CANCELLED_EVENTS, current: 'CANCELLED' },
          ].map((example) => (
            <div
              key={example.title}
              className="rounded-ui border border-line bg-white p-4"
            >
              <h3 className="mb-3 text-sm font-semibold text-ink">
                {example.title}
              </h3>
              <OrderTimeline
                events={example.events}
                current={example.current as OrderStatus}
              />
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-4">
        <SectionHeader title="Mes commandes" />
        <div className="grid gap-3 sm:grid-cols-2">
          {ORDERS.map((order) => (
            <OrderSummaryCard key={order.number} order={order} />
          ))}
        </div>
      </section>

      <section className="space-y-4">
        <SectionHeader title="Notes en étoiles" />
        <div className="space-y-2 rounded-ui border border-line bg-white p-4">
          {[0, 3.5, 5].map((value) => (
            <div key={value} className="flex flex-wrap items-center gap-3">
              <StarRating value={value} showValue />
              <span className="text-sm text-stock-order">
                Note brute : {formatRating(value)}
              </span>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-4">
        <SectionHeader title="Donner une note" />
        <div className="max-w-sm rounded-ui border border-line bg-white p-4">
          <StarRatingInputDemo />
        </div>
      </section>

      <section className="space-y-4">
        <SectionHeader title="Résumé des avis" />
        <div className="grid gap-4 lg:grid-cols-2">
          <ReviewSummary
            average={4.6}
            count={12}
            distribution={{ 1: 0, 2: 1, 3: 1, 4: 2, 5: 8 }}
          />
          <ReviewSummary
            average={0}
            count={0}
            distribution={{ 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }}
          />
        </div>
      </section>

      <section className="space-y-4">
        <SectionHeader title="Avis des clients" />
        <div className="grid gap-3 lg:grid-cols-2">
          {REVIEWS.map((review) => (
            <ReviewCard key={review.id} review={review} />
          ))}
        </div>
      </section>

      <section className="space-y-4">
        <SectionHeader title="Carte produit (rappel)" as="h2" />
        <div className="max-w-xs">
          <ProductCard
            product={{
              href: '/produits/canne-horizon',
              name: 'Canne surfcasting Horizon 4,20 m',
              brand: 'Démo Horizon',
              image: CANNE,
              price: '189.900',
              compareAtPrice: '219.000',
              stockStatus: 'IN_STOCK',
            }}
          />
        </div>
      </section>

    </div>
  );
}
