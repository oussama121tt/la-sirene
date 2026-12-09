'use client';

import { buttonVariants } from '@la-sirene/ui/button';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { OrderConfirmation } from '../../../../components/commande/OrderConfirmation';
import {
  peekPlacedOrderReceipt,
  type PlacedOrderReceipt,
} from '../../../../lib/commande/checkout-storage';

export function ConfirmationContent({ numero }: { numero: string }) {
  // null jusqu'à l'effet qui suit l'hydratation : le serveur n'a pas accès
  // à sessionStorage. Lecture non destructive : en développement, le mode
  // strict de React monte l'effet deux fois, et une lecture qui efface
  // perdrait la commande dès le deuxième passage.
  const [receipt, setReceipt] = useState<PlacedOrderReceipt | null | undefined>(
    null,
  );

  useEffect(() => {
    const stored = peekPlacedOrderReceipt();
    setReceipt(stored && stored.orderNumber === numero ? stored : undefined);
  }, [numero]);

  if (receipt === null) {
    return (
      <div
        aria-busy="true"
        className="h-40 animate-pulse rounded-ui border border-line bg-white"
      />
    );
  }

  if (!receipt) {
    return (
      <div className="space-y-3 rounded-ui border border-line bg-white p-4 text-center">
        <p className="text-stock-order">Aucune commande à afficher.</p>
        <Link href="/" className={buttonVariants({})}>
          Retour à l’accueil
        </Link>
      </div>
    );
  }

  return (
    <OrderConfirmation
      orderNumber={receipt.orderNumber}
      phone={receipt.phone}
      email={receipt.email}
    />
  );
}
