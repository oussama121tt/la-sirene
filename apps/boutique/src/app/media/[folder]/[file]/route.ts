// Relais d'images : la boutique ne parle qu'à elle-même, jamais à l'adresse
// interne de l'API. Contrairement à une réécriture Next (rewrites), ce
// gestionnaire choisit lui-même ce qu'il transmet : seuls GET et HEAD sont
// permis (les autres méthodes reçoivent 405 par défaut, Next ne gérant que
// celles exportées ici), le chemin doit correspondre exactement à un fichier
// que l'API fabrique, aucun en-tête ni cookie du navigateur n'est envoyé à
// l'API, et aucun en-tête de l'API autre que son type n'est renvoyé.
const FOLDERS = new Set(['categories', 'products', 'brands', 'hero']);
const FILE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}-(?:400|800|1600)\.webp$/;
const TIMEOUT_MS = 5_000;

function apiOrigin(): string {
  const target = process.env.API_INTERNAL_URL ?? process.env.NEXT_PUBLIC_API_URL;
  if (!target) throw new Error('API_INTERNAL_URL / NEXT_PUBLIC_API_URL manquante');
  return target.replace(/\/$/, '');
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ folder: string; file: string }> },
) {
  const { folder, file } = await params;
  if (!FOLDERS.has(folder) || !FILE.test(file)) {
    return new Response(null, { status: 404 });
  }
  let upstream: Response;
  try {
    upstream = await fetch(`${apiOrigin()}/media/${folder}/${file}`, {
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    return new Response(null, { status: 504 });
  }
  if (!upstream.ok || !upstream.body) {
    return new Response(null, { status: upstream.status === 404 ? 404 : 502 });
  }
  return new Response(upstream.body, {
    status: 200,
    headers: {
      'Content-Type': upstream.headers.get('content-type') ?? 'image/webp',
      'Cache-Control': 'public, max-age=31536000, immutable',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

export const HEAD = GET;
