// CSP stricte : seuls les scripts portant le nonce de la requête s'exécutent.
import { NextResponse, type NextRequest } from 'next/server';

export function proxy(request: NextRequest) {
  const nonce = btoa(crypto.randomUUID());
  const dev = process.env.NODE_ENV === 'development';
  const api = new URL(process.env.NEXT_PUBLIC_API_URL!).origin;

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
    // Images de l'API ; « blob: » pour l'aperçu avant envoi.
    `img-src 'self' data: blob: ${api}`,
    "font-src 'self'",
    `connect-src 'self' ${api}${dev ? ' ws:' : ''}`,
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
  // /api et /media sont relayés vers l'API : ils gardent ses en-têtes.
  matcher: ['/((?!_next/static|_next/image|favicon.ico|api/|media/).*)'],
};
