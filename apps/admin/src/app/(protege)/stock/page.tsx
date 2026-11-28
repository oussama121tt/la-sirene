import type { Metadata } from 'next';
import { Suspense } from 'react';
import { StockScreen } from '../../../components/stock/stock-screen';

export const metadata: Metadata = { title: 'Stock' };

export default function StockPage() {
  // L'onglet et le filtre se lisent dans l'adresse.
  return (
    <Suspense>
      <StockScreen />
    </Suspense>
  );
}
