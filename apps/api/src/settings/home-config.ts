// Bannière de l'accueil et réseaux sociaux : valeurs par défaut et validation.

export const HERO_DEFAULTS = {
  title: "L'aventure commence ici.",
  slogan: 'PÊCHE • CAMPING • OUTDOOR',
  text: 'Équipez vos passions, vivez vos aventures.',
  ctaLabel: 'Découvrir nos produits',
  ctaHref: '/recherche',
} as const;

export const CTA_LABEL_MAX = 30;

// eslint-disable-next-line no-control-regex
const CONTROL = /[\u0000-\u001F\u007F]/;

/**
 * Un lien interne : un chemin du site. Refusés : « // » et « /\ » (adresse
 * sans protocole), toute barre oblique inverse, tout caractère de contrôle ou
 * espace, et les chemins de l'API et de l'administration.
 */
export function isInternalLink(value: unknown): boolean {
  if (typeof value !== 'string' || value.length === 0 || value.length > 200) {
    return false;
  }
  if (!value.startsWith('/') || value.startsWith('//')) return false;
  if (value.includes('\\') || CONTROL.test(value) || /\s/.test(value)) {
    return false;
  }
  if (/^\/(api|admin)(\/|$|\?|#)/i.test(value)) return false;
  // Même chemin décodé : « /%2F/evil » ou « /%5C » ne passent pas.
  try {
    const decoded = decodeURIComponent(value);
    if (decoded.startsWith('//') || decoded.includes('\\')) return false;
  } catch {
    return false;
  }
  return true;
}

export const SOCIAL_HOSTS = {
  facebook: ['facebook.com', 'fb.com', 'fb.me'],
  instagram: ['instagram.com'],
  tiktok: ['tiktok.com'],
} as const;
export type Social = keyof typeof SOCIAL_HOSTS;

/** Une adresse https du bon réseau, sans identifiants ni caractères de contrôle. */
export function isSocialUrl(platform: Social, value: unknown): boolean {
  if (typeof value !== 'string' || value.length === 0 || value.length > 200) {
    return false;
  }
  if (CONTROL.test(value) || /\s/.test(value)) return false;
  const url = URL.parse(value);
  if (!url || url.protocol !== 'https:') return false;
  if (url.username || url.password || url.port) return false;
  return SOCIAL_HOSTS[platform].some(
    (host) => url.hostname === host || url.hostname.endsWith(`.${host}`),
  );
}
