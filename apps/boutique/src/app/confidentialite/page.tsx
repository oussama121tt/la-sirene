import type { Metadata } from 'next';
import { LegalPage } from '../../components/legal/legal-page';
import { getLegal } from '../../lib/api';
import { pageMetadata } from '../../lib/seo';

export const metadata: Metadata = pageMetadata({
  title: 'Politique de confidentialité',
  description:
    'Données collectées par La Sirène, durées de conservation et droits des clients.',
  path: '/confidentialite',
});

export default async function Page() {
  return <LegalPage page={await getLegal('confidentialite')} />;
}
