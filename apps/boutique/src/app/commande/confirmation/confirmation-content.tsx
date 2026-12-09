'use client';

import { buttonVariants } from '@la-sirene/ui/button';
import Link from 'next/link';
import { useRef } from 'react';
import { OrderConfirmation } from '../../../components/commande/OrderConfirmation';
import { takePlacedOrderReceipt } from '../../../lib/commande/checkout-storage';

export function ConfirmationContent() {
  // Lue une seule fois : un rechargement de cette page n'a plus rien à
  // montrer (la commande n'est plus « en cours »).
  const receipt = useRef(takePlacedOrderReceipt());

  if (!receipt.current) {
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
      orderNumber={receipt.current.orderNumber}
      phone={receipt.current.phone}
      email={receipt.current.email}
    />
  );
}
