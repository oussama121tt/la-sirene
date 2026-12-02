import type { Metadata } from 'next';
import { HomeSections } from '../../components/home/home-sections';
import { JsonLd } from '../../components/json-ld';
import { getHome } from '../../lib/api';
import { organizationJsonLd } from '../../lib/json-ld';
import { getShop } from '../../lib/shop-data';
import { pageMetadata } from '../../lib/seo';

export const metadata: Metadata = pageMetadata({
  title: 'La Sirène | Matériel de pêche en Tunisie',
  absoluteTitle: true,
  description:
    'Cannes, moulinets, leurres, turluttes et accessoires : tout pour la pêche en mer en Tunisie. Livraison partout, paiement à la livraison.',
  path: '/',
});

// Une seule requête au catalogue (mise en cache) ; rien n'est demandé de plus
// par le navigateur au chargement.
export default async function Home() {
  const [home, shop] = await Promise.all([getHome(), getShop()]);
  return (
    <>
      <JsonLd data={organizationJsonLd(shop)} />
      <HomeSections data={home} phone={shop.phone} />
    </>
  );
}
