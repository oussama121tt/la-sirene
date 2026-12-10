import type { Metadata } from 'next';
import { OrderDetailScreen } from '../../../../components/commandes/OrderDetailScreen';

export const metadata: Metadata = { title: 'Commande' };

export default async function OrderPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <OrderDetailScreen key={id} id={id} />;
}
