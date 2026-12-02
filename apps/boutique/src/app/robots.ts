import type { MetadataRoute } from 'next';
import { absoluteUrl } from '../lib/site';

// Tout est ouvert aux moteurs, sauf les résultats de recherche et les routes
// techniques de la boutique.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', allow: '/', disallow: ['/recherche', '/api/'] },
    sitemap: absoluteUrl('/sitemap.xml'),
  };
}
