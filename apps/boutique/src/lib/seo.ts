import type { Metadata } from 'next';
import { SITE_NAME } from './site';

/** Image de partage par défaut : le logo de la boutique. */
const DEFAULT_IMAGE = {
  url: '/logo/logo-256.png',
  width: 256,
  height: 256,
  alt: SITE_NAME,
};

export interface ShareImage {
  url: string;
  width?: number;
  height?: number;
  alt?: string;
}

/**
 * Titre, description, adresse canonique, Open Graph et Twitter d'une page
 * publique. Les adresses relatives se résolvent avec `metadataBase`.
 */
export function pageMetadata(options: {
  title: string;
  description: string;
  /** Adresse de la page, sans filtres (« /promos »). */
  path: string;
  /** Une image de partage propre à la page (sinon, le logo). */
  image?: ShareImage;
  /** Le titre complet : pas de « | La Sirène » ajouté (accueil). */
  absoluteTitle?: boolean;
  noindex?: boolean;
}): Metadata {
  const { title, description, path } = options;
  const image = options.image ?? DEFAULT_IMAGE;
  const fullTitle = options.absoluteTitle ? title : `${title} | ${SITE_NAME}`;
  return {
    title: options.absoluteTitle ? { absolute: title } : title,
    description,
    alternates: { canonical: path },
    openGraph: {
      type: 'website',
      siteName: SITE_NAME,
      locale: 'fr_TN',
      title: fullTitle,
      description,
      url: path,
      images: [image],
    },
    twitter: {
      card: options.image ? 'summary_large_image' : 'summary',
      title: fullTitle,
      description,
      images: [image.url],
    },
    ...(options.noindex ? { robots: { index: false, follow: true } } : {}),
  };
}
