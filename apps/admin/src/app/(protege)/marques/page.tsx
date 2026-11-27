import type { Metadata } from 'next';
import { BrandsManager } from '../../../components/brands-manager';

export const metadata: Metadata = { title: 'Marques' };

export default function BrandsPage() {
  return <BrandsManager />;
}
