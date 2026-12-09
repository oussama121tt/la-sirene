import type { NextConfig } from 'next';

const apiUrl = process.env.NEXT_PUBLIC_API_URL;
if (!apiUrl) {
  throw new Error(
    'NEXT_PUBLIC_API_URL manquante : adresse publique de l\'API',
  );
}

if (!process.env.SITE_URL) {
  throw new Error(
    "SITE_URL manquante : adresse publique de la boutique (canoniques, plan du site)",
  );
}

// CSP sans nonce : les pages de la boutique restent statiques, donc rapides.
// En contrepartie, les scripts en ligne de Next doivent être autorisés.
const dev = process.env.NODE_ENV === 'development';
const csp = [
  "default-src 'none'",
  `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ''}`,
  "style-src 'self' 'unsafe-inline'",
  // Les photos sont servies par l'API.
  `img-src 'self' data: ${new URL(apiUrl).origin}`,
  "font-src 'self'",
  `connect-src 'self' ${new URL(apiUrl).origin}${dev ? ' ws:' : ''}`,
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');

const securityHeaders = [
  { key: 'Content-Security-Policy', value: csp },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  {
    key: 'Permissions-Policy',
    value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
  },
];

const nextConfig: NextConfig = {
  // Image Docker : un dossier autonome, sans le reste du monorepo.
  output: 'standalone',
  // Pas de fichiers d'instructions générés par « next dev ».
  agentRules: false,
  poweredByHeader: false,
  // Un fichier « page.dev.tsx » n'est une page qu'en développement : en
  // production, ni la route, ni son titre, ni son code ne sont construits.
  pageExtensions: dev ? ['dev.tsx', 'tsx', 'ts'] : ['tsx', 'ts'],
  // En haut : en bas, l'indicateur de développement masquerait la navigation.
  devIndicators: { position: 'top-right' },
  transpilePackages: ['@la-sirene/ui', '@la-sirene/format'],
  // Le CSS (9 ko) est placé dans la page : une requête de moins avant l'affichage.
  experimental: { inlineCss: true },
  // Les images de l'API sont servies à l'adresse de la boutique (voir
  // src/app/media/[folder]/[file]/route.ts, qui choisit ce qu'il relaie au
  // lieu de tout transmettre comme le ferait une réécriture) : elles
  // s'affichent quelle que soit l'adresse du site, et l'URL interne reste
  // côté serveur, jamais envoyée au navigateur.
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }];
  },
};

export default nextConfig;
