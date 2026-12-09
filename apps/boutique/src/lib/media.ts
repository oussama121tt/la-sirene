// Les images de l'API sont relayées par la boutique sous /media/ (voir
// next.config.ts) : la page les demande à sa propre adresse. Elles s'affichent
// ainsi quelle que soit l'adresse du site (local, partage, production).

/** Seuls les fichiers fabriqués par l'API, comme elle les sert. */
const MEDIA_URL =
  /^https?:\/\/[^/]+(\/media\/(?:categories|products|brands|hero)\/[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}-(?:400|800|1600)\.webp)$/;

/** Une adresse d'image de l'API devient un chemin du site ; le reste ne change pas. */
export function sameOriginMedia(url: string): string {
  return MEDIA_URL.exec(url)?.[1] ?? url;
}

/** Applique sameOriginMedia à toutes les chaînes d'une réponse de l'API. */
export function withSameOriginMedia<T>(value: T): T {
  if (typeof value === 'string') {
    return sameOriginMedia(value) as T;
  }
  if (Array.isArray(value)) {
    return value.map(withSameOriginMedia) as T;
  }
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([key, child]) => [
        key,
        withSameOriginMedia(child),
      ]),
    ) as T;
  }
  return value;
}
