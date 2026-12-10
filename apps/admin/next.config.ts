import type { NextConfig } from 'next';

if (!process.env.NEXT_PUBLIC_API_URL) {
  throw new Error(
    'NEXT_PUBLIC_API_URL manquante : copier .env.example en .env.local.',
  );
}

// La CSP, qui dépend d'un nonce par requête, est posée par src/proxy.ts.
const securityHeaders = [
  { key: 'Referrer-Policy', value: 'no-referrer' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  {
    key: 'Permissions-Policy',
    // Caméra : pour le scan des codes-barres, par cette application seule.
    value: 'camera=(self), microphone=(), geolocation=(), payment=(), usb=()',
  },
  { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
];

/** Adresse de l'API vue du serveur de l'admin, jamais envoyée au navigateur. */
const apiTarget = (
  process.env.API_INTERNAL_URL ?? process.env.NEXT_PUBLIC_API_URL
).replace(/\/$/, '');

const nextConfig: NextConfig = {
  // Image Docker : un dossier autonome, sans le reste du monorepo.
  output: 'standalone',
  // Pas de fichiers d'instructions générés par « next dev ».
  agentRules: false,
  poweredByHeader: false,
  // En haut : en bas, l'indicateur de développement masquerait la navigation.
  devIndicators: { position: 'top-right' },
  transpilePackages: ['@la-sirene/ui', '@la-sirene/format'],
  // Le navigateur ne parle qu'à l'admin : l'API et ses images sont relayées.
  // Le cookie de session reste du même site, que l'admin soit ouvert en local
  // ou par une adresse partagée.
  async rewrites() {
    return [
      { source: '/api/:path*', destination: `${apiTarget}/api/:path*` },
      {
        source: '/media/:folder(categories|products|brands|hero)/:file',
        destination: `${apiTarget}/media/:folder/:file`,
      },
    ];
  },
  experimental: {
    // Les exports Excel peuvent être longs (voir lib/excel.ts).
    proxyTimeout: 120_000,
  },
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }];
  },
};

export default nextConfig;
