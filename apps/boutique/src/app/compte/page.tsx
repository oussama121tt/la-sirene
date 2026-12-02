import type { Metadata } from 'next';
import { Placeholder } from '../../components/placeholder';
import { pageMetadata } from '../../lib/seo';

export const metadata: Metadata = pageMetadata({
  title: 'Compte',
  description: 'Votre compte La Sirène.',
  path: '/compte',
  noindex: true,
});

export default function Page() {
  return <Placeholder title="Compte" />;
}
