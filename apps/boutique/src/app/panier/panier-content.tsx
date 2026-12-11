'use client';

import { buttonVariants } from '@la-sirene/ui/button';
import Link from 'next/link';
import { useCart } from '../../components/cart-provider';
import { CartLineItem } from '../../components/commande/CartLineItem';
import { CartSummary } from '../../components/commande/CartSummary';
import { CouponField } from '../../components/commande/CouponField';
import { CartAssociated } from '../../components/commande/cart-associated';
import { EmptyCart } from '../../components/commande/EmptyCart';

export function PanierContent() {
  const {
    items,
    priced,
    status,
    setQuantity,
    remove,
    couponCode,
    applyCoupon,
    removeCoupon,
  } = useCart();

  if (items.length === 0) {
    return <EmptyCart />;
  }

  if (status === 'error') {
    return (
      <div className="space-y-3 rounded-ui border border-line bg-white p-4">
        <p className="text-stock-order">
          Impossible de recalculer votre panier pour le moment. Réessayez dans
          quelques instants.
        </p>
      </div>
    );
  }

  if (!priced) {
    return (
      <div
        aria-busy="true"
        className="h-40 animate-pulse rounded-ui border border-line bg-white"
      />
    );
  }

  const busy = status === 'loading';

  return (
    <div className="space-y-4 lg:grid lg:grid-cols-[1fr_320px] lg:items-start lg:gap-6 lg:space-y-0">
      <div className="space-y-3">
        {priced.changed && (
          <p
            role="status"
            className="rounded-ui bg-surface px-4 py-2 text-sm text-stock-order"
          >
            Certaines quantités ont été ajustées selon le stock disponible.
          </p>
        )}
        <div className="divide-y divide-line rounded-ui border border-line bg-white px-4">
          {priced.items.map((line) => (
            <CartLineItem
              key={line.id}
              line={line}
              busy={busy}
              onQuantityChange={(quantity) => setQuantity(line.id, quantity)}
              onRemove={() => remove(line.id)}
            />
          ))}
        </div>
        <CouponField
          appliedCode={couponCode}
          onApply={applyCoupon}
          onRemove={removeCoupon}
        />
      </div>

      <CartSummary totals={priced.totals} className="lg:sticky lg:top-4">
        <Link
          href="/commande/livraison"
          className={buttonVariants({ fullWidth: true })}
        >
          Passer la commande
        </Link>
      </CartSummary>
      <div className="lg:col-span-2">
        <CartAssociated />
      </div>
    </div>
  );
}
