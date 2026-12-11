import { NextResponse, type NextRequest } from 'next/server';

const apiUrl = process.env.NEXT_PUBLIC_API_URL;
if (!apiUrl) {
  throw new Error(
    "NEXT_PUBLIC_API_URL manquante : adresse publique de l'API",
  );
}
const dev = process.env.NODE_ENV === 'development';
const apiOrigin = new URL(apiUrl).origin;

/** CSP par requête : un nonce distinct pour chaque page, jamais réutilisé. */
export function buildCsp(nonce: string): string {
  return [
    "default-src 'none'",
    // 'strict-dynamic' : les scripts de Next, chargés par le script
    // initial autorisé par le nonce, n'ont pas besoin d'être listés un par
    // un. Aucun script en ligne non signé ne s'exécute.
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ''}`,
    "style-src 'self' 'unsafe-inline'",
    // Les photos sont servies par l'API.
    `img-src 'self' data: ${apiOrigin}`,
    "font-src 'self'",
    `connect-src 'self' ${apiOrigin}${dev ? ' ws:' : ''}`,
    "manifest-src 'self'",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; ');
}

export function middleware(request: NextRequest) {
  const nonce = crypto.randomUUID().replace(/-/g, '');
  const csp = buildCsp(nonce);

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-nonce', nonce);

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set('Content-Security-Policy', csp);
  return response;
}

export const config = {
  // Jamais sur les fichiers statiques ni les images : un nonce par requête
  // n'a pas de sens pour eux, et générer la CSP à chaque fichier est inutile.
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
