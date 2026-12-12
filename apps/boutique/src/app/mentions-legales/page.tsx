import type { Metadata } from 'next';
import { LegalPage } from '../../components/legal/legal-page';
import { getLegal } from '../../lib/api';
import { pageMetadata } from '../../lib/seo';

export const metadata: Metadata = pageMetadata({
  title: 'Mentions légales',
  description:
    'Éditeur, hébergeur et propriété intellectuelle du site La Sirène.',
  path: '/mentions-legales',
});

export default async function Page() {
  return <LegalPage page={await getLegal('mentions-legales')} />;
}
