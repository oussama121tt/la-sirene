import { HomeSections } from '../../components/home/home-sections';
import { getHome } from '../../lib/api';

// Une seule requête au catalogue (mise en cache) ; rien n'est demandé de plus
// par le navigateur au chargement.
export default async function Home() {
  return <HomeSections data={await getHome()} />;
}
