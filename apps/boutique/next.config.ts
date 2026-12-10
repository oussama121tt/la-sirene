import type { NextConfig } from 'next';

const apiUrl = process.env.NEXT_PUBLIC_API_URL;
if (!apiUrl) {
  throw new Error(
    'NEXT_PUBLIC_API_URL manquante : adresse publique de l\'API',
  );
}

/** Adresse de l'API vue du serveur de la boutique, jamais envoyée au navigateur. */
const apiInternalUrl = process.env.API_INTERNAL_URL ?? apiUrl;

if (!process.env.SITE_URL) {
  throw new Error(
    "SITE_URL manquante : adresse publique de la boutique (canoniques, plan du site)",
  );
}

const dev = process.env.NODE_ENV === 'development';

// Content-Security-Policy : src/proxy.ts, qui a besoin d'un nonce distinct
// par requête (impossible ici, ces en-têtes sont figés à la construction).
const securityHeaders = [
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
  //
  // Le reste de l'API (panier, commande, compte, avis…) est relayé de la
  // même façon que l'admin (voir apps/admin/next.config.ts) : le navigateur
  // ne parle qu'à l'adresse de la boutique, quelle qu'elle soit (Wi-Fi local
  // compris). Le cookie du compte client reste ainsi du même site.
  async rewrites() {
    const apiTarget = apiInternalUrl.replace(/\/$/, '');
    // Jamais /api/admin/* : rien d'autre que la boutique elle-même ici.
    return [
      {
        source: '/api/:path((?!admin/).*)',
        destination: `${apiTarget}/api/:path`,
      },
    ];
  },
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }];
  },
};

export default nextConfig;
