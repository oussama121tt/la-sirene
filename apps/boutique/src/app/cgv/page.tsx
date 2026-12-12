import type { Metadata } from 'next';
import { LegalPage } from '../../components/legal/legal-page';
import { getLegal } from '../../lib/api';
import { pageMetadata } from '../../lib/seo';

export const metadata: Metadata = pageMetadata({
  title: 'Conditions générales de vente',
  description:
    'Commande, livraison, paiement à la livraison, retours et garanties chez La Sirène.',
  path: '/cgv',
});

export default async function Page() {
  return <LegalPage page={await getLegal('cgv')} />;
}
