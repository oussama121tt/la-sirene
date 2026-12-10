// CSP stricte : seuls les scripts portant le nonce de la requête s'exécutent.
import { NextResponse, type NextRequest } from 'next/server';

// Sans reverse proxy de confiance devant ce serveur Next (TRUST_PROXY=true,
// posé quand c'en est un, p. ex. Caddy en production), X-Forwarded-For ne
// peut venir que du client lui-même : le conserver permettrait à n'importe
// qui de usurper une adresse et de contourner les limites par IP de l'API
// (qui, elle, fera confiance à ce que ce relais lui transmet). Retiré par
// défaut ; jamais fabriqué ici (voir API_INTERNAL_URL et TRUST_PROXY côté API).
const trustProxy = process.env.TRUST_PROXY === 'true';

export function proxy(request: NextRequest) {
  // /api et /media gardent les en-têtes de l'API, CSP comprise : seul le
  // retrait éventuel de X-Forwarded-For les concerne ici.
  if (/^\/(api|media)\//.test(request.nextUrl.pathname)) {
    const headers = new Headers(request.headers);
    if (!trustProxy) headers.delete('x-forwarded-for');
    return NextResponse.next({ request: { headers } });
  }

  const nonce = btoa(crypto.randomUUID());
  const dev = process.env.NODE_ENV === 'development';

  const csp = [
    "default-src 'none'",
    // « unsafe-eval » et les styles en ligne ne servent qu'au développement.
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ''}`,
    `style-src 'self' ${dev ? "'unsafe-inline'" : `'nonce-${nonce}'`}`,
    // Seul attribut style admis : celui que next/image pose sur ses images.
    ...(dev
      ? []
      : [
          "style-src-attr 'unsafe-hashes' 'sha256-zlqnbDt84zf1iSefLU/ImC54isoprH/MRiVZGskwexk='",
        ]),
    // Images de l'API, relayées sous /media (next.config.ts) : jamais son
    // adresse interne. « blob: » pour l'aperçu avant envoi.
    "img-src 'self' data: blob:",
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

  // Next lit le nonce dans l'en-tête de la requête pour l'ajouter aux scripts.
  const headers = new Headers(request.headers);
  headers.set('Content-Security-Policy', csp);
  const response = NextResponse.next({ request: { headers } });
  response.headers.set('Content-Security-Policy', csp);
  return response;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
