// L'adresse publique de la boutique (SITE_URL), pour les adresses absolues :
// canoniques, Open Graph, plan du site et données structurées. Ce n'est pas un
// secret : elle est visible de tous.

export const SITE_NAME = 'La Sirène';

/** Lue à la demande : la compilation signale l'oubli avec un message clair. */
export function siteUrl(): URL {
  const value = process.env.SITE_URL;
  if (!value) {
    throw new Error(
      'SITE_URL manquante : adresse publique de la boutique (par exemple https://la-sirene.tn).',
    );
  }
  return new URL(value);
}

/** « /produit/x » → « https://la-sirene.tn/produit/x ». */
export const absoluteUrl = (path: string): string =>
  new URL(path, siteUrl()).toString();
