import type { Metadata } from 'next';
import { CouponsScreen } from '../../../components/promos/CouponsScreen';

export const metadata: Metadata = { title: 'Codes promo' };

export default function CouponsPage() {
  return <CouponsScreen />;
}
