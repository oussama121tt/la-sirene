// Les listes du navigateur (« Afficher plus », compteur des filtres) passent par
// la boutique : seule l'API parle à la base, et le navigateur n'a pas à la
// connaître. Seuls les paramètres de liste connus sont transmis (liste
// blanche, voir list-proxy) ; l'API les valide à son tour.
import { CatalogError, getSearch } from '../../../lib/api';
import { allowedParams } from '../../../lib/list-proxy';

export const runtime = 'nodejs';
const MAX_URL = 2000;
const NO_STORE = { 'Cache-Control': 'no-store' };

export async function GET(request: Request) {
  if (request.url.length > MAX_URL) {
    return Response.json(
      { message: 'Adresse trop longue.' },
      { status: 414, headers: NO_STORE },
    );
  }
  try {
    const { items, total } = await getSearch(
      allowedParams(new URL(request.url).searchParams),
    );
    return Response.json({ items, total }, { headers: NO_STORE });
  } catch (error) {
    const status =
      error instanceof CatalogError && [400, 404].includes(error.status)
        ? error.status
        : 502;
    return Response.json(
      { message: 'La liste est indisponible.' },
      { status, headers: NO_STORE },
    );
  }
}
