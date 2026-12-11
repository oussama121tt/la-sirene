// CSP stricte : seuls les scripts portant le nonce de la requête s'exécutent.
// Next 16 a renommé le fichier middleware.ts en proxy.ts : un middleware.ts
// à la racine (ancien nom, ancien emplacement) n'est pas chargé du tout.
import { NextResponse, type NextRequest } from 'next/server';

const dev = process.env.NODE_ENV === 'development';

// Sans reverse proxy de confiance devant ce serveur Next (TRUST_PROXY=true,
// posé quand c'en est un, p. ex. Caddy en production), X-Forwarded-For ne
// peut venir que du client lui-même : le conserver permettrait à n'importe
// qui de usurper une adresse et de contourner les limites par IP de l'API
// (qui, elle, fera confiance à ce que ce relais lui transmet). Retiré par
// défaut ; jamais fabriqué ici (voir API_INTERNAL_URL et TRUST_PROXY côté API).
const trustProxy = process.env.TRUST_PROXY === 'true';

/** Méthodes relayées vers l'API : aucune autre (TRACE, CONNECT…) ne passe. */
export const RELAY_METHODS = [
  'GET',
  'HEAD',
  'POST',
  'PUT',
  'PATCH',
  'DELETE',
  'OPTIONS',
];
/** En-têtes d'adresse que seul un reverse proxy de confiance peut fournir. */
export const FORWARDED_HEADERS = [
  'x-forwarded-for',
  'x-forwarded-host',
  'x-real-ip',
  'forwarded',
];

/** CSP par requête : un nonce distinct pour chaque page, jamais réutilisé. */
export function buildCsp(nonce: string): string {
  return [
    "default-src 'none'",
    // 'strict-dynamic' : les scripts de Next, chargés par le script
    // initial autorisé par le nonce, n'ont pas besoin d'être listés un par
    // un. Aucun script en ligne non signé ne s'exécute.
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ''}`,
    "style-src 'self' 'unsafe-inline'",
    // Les photos sont relayées sous /media (next.config.ts) : jamais
    // l'adresse interne de l'API.
    "img-src 'self' data:",
    "font-src 'self'",
    // L'API est relayée sous /api (next.config.ts) : le navigateur ne parle
    // jamais à son adresse directement, où qu'elle soit (étape 4.8).
    `connect-src 'self'${dev ? ' ws:' : ''}`,
    "manifest-src 'self'",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; ');
}

export function proxy(request: NextRequest) {
  // /api et /media sont relayés vers l'API (next.config.ts, route.ts) : ils
  // gardent ses en-têtes, CSP comprise ; seul le retrait éventuel de
  // X-Forwarded-For les concerne ici.
  if (/^\/(api|media)\//.test(request.nextUrl.pathname)) {
    if (!RELAY_METHODS.includes(request.method)) {
      return new NextResponse(null, {
        status: 405,
        headers: { Allow: RELAY_METHODS.join(', ') },
      });
    }
    const headers = new Headers(request.headers);
    if (!trustProxy) {
      for (const name of FORWARDED_HEADERS) headers.delete(name);
    }
    return NextResponse.next({ request: { headers } });
  }

  const nonce = crypto.randomUUID().replace(/-/g, '');
  const csp = buildCsp(nonce);

  // Next lit la CSP dans l'en-tête de la requête pour nonce ses propres
  // scripts (hydratation, blocs de données) sans qu'on les liste un par un.
  const headers = new Headers(request.headers);
  headers.set('Content-Security-Policy', csp);
  const response = NextResponse.next({ request: { headers } });
  response.headers.set('Content-Security-Policy', csp);
  return response;
}

export const config = {
  // Jamais sur les fichiers statiques ni les images : un nonce par requête
  // n'a pas de sens pour eux, et générer la CSP à chaque fichier est inutile.
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
