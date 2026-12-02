import { createHash, timingSafeEqual } from 'node:crypto';
import { revalidateTag } from 'next/cache';

export const runtime = 'nodejs';
const TAG = /^(catalogue|settings|product:[a-z0-9]+(?:-[a-z0-9]+)*|category:[a-z0-9]+(?:-[a-z0-9]+)*)$/;
function validSecret(received: string | null, expected: string | undefined) {
  if (!received || !expected) return false;
  const a = createHash('sha256').update(received).digest();
  const b = createHash('sha256').update(expected).digest();
  return timingSafeEqual(a, b);
}

export async function POST(request: Request) {
  if (!validSecret(request.headers.get('x-revalidate-secret'), process.env.REVALIDATE_SECRET)) {
    return new Response(null, { status: 401 });
  }
  let body: unknown;
  try { body = await request.json(); } catch { return Response.json({ message: 'Corps JSON invalide.' }, { status: 400 }); }
  if (!body || typeof body !== 'object' || Array.isArray(body) || Object.keys(body).length !== 1 || !Array.isArray((body as { tags?: unknown }).tags)) return Response.json({ message: 'Liste de tags invalide.' }, { status: 400 });
  const tags = (body as { tags: unknown[] }).tags;
  if (tags.length > 10 || tags.length < 1 || tags.some(tag => typeof tag !== 'string' || !TAG.test(tag))) return Response.json({ message: 'Liste de tags invalide.' }, { status: 400 });
  for (const tag of new Set(tags as string[])) revalidateTag(tag, 'max');
  return Response.json({ revalidated: true });
}
