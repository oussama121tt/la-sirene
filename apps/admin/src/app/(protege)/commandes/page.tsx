import type { Metadata } from 'next';
import { OrdersScreen } from '../../../components/commandes/OrdersScreen';

export const metadata: Metadata = { title: 'Commandes' };

export default function OrdersPage() {
  return <OrdersScreen />;
}
