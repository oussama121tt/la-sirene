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

const nextConfig: NextConfig = {
  // Pas de fichiers d'instructions générés par « next dev ».
  agentRules: false,
  poweredByHeader: false,
  // En haut : en bas, l'indicateur de développement masquerait la navigation.
  devIndicators: { position: 'top-right' },
  transpilePackages: ['@la-sirene/ui', '@la-sirene/format'],
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }];
  },
};

export default nextConfig;
