'use client';

import { buttonVariants } from '@la-sirene/ui/button';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { OrderConfirmation } from '../../../components/commande/OrderConfirmation';
import {
  clearPlacedOrderReceipt,
  peekPlacedOrderReceipt,
  type PlacedOrderReceipt,
} from '../../../lib/commande/checkout-storage';

export function ConfirmationContent() {
  // null = pas encore lu (le serveur n'a pas accès à sessionStorage) ;
  // undefined = lu, rien à montrer. Lue dans un effet, jamais pendant le
  // rendu, pour ne rien effacer deux fois en mode strict.
  const [receipt, setReceipt] = useState<PlacedOrderReceipt | null | undefined>(
    null,
  );

  useEffect(() => {
    setReceipt(peekPlacedOrderReceipt() ?? undefined);
    return () => clearPlacedOrderReceipt();
  }, []);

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
