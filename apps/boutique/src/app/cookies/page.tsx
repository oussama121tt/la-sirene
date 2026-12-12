import type { Metadata } from 'next';
import { LegalPage } from '../../components/legal/legal-page';
import { getLegal } from '../../lib/api';
import { pageMetadata } from '../../lib/seo';

export const metadata: Metadata = pageMetadata({
  title: 'Cookies et stockage',
  description:
    'Cookies et stockage du navigateur utilisés par La Sirène : uniquement ce qui est nécessaire.',
  path: '/cookies',
});

export default async function Page() {
  return <LegalPage page={await getLegal('cookies')} />;
}
