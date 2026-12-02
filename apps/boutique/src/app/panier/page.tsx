import type { Metadata } from 'next';
import { Placeholder } from '../../components/placeholder';
import { pageMetadata } from '../../lib/seo';

export const metadata: Metadata = pageMetadata({
  title: 'Panier',
  description: 'Votre panier La Sirène.',
  path: '/panier',
  noindex: true,
});

export default function Page() {
  return <Placeholder title="Panier" />;
}
