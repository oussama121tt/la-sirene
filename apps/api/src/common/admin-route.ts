const ADMIN_PATTERN = /^\/api\/admin(\/|$)/;

/**
 * Une requête vise-t-elle l'administration ? On se fie au motif de la route
 * trouvée par Fastify. Sans motif exact (préflight CORS, 404), on décode
 * l'URL ; dans le doute, c'est une route d'administration.
 */
export function isAdminRequest(request: {
  url: string;
  routeOptions: { url?: string };
}): boolean {
  const pattern = request.routeOptions.url;
  if (pattern !== undefined && pattern !== '*') {
    return ADMIN_PATTERN.test(pattern);
  }
  try {
    const path = decodeURIComponent(request.url.split('?')[0]);
    return /^\/+api\/+admin(\/|$)/i.test(path);
  } catch {
    return true;
  }
}
