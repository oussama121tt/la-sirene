import type { Metadata } from 'next';
import { isRefined, type ListFilters } from './list-query';
import { pageMetadata, type ShareImage } from './seo';

/**
 * Une page avec filtres ou tri : « noindex,follow » et canonique vers la page
 * sans filtres. Les pages 2 et suivantes pointent vers elles-mêmes.
 */
export function listMetadata(options: {
  title: string;
  description?: string;
  basePath: string;
  filters: ListFilters;
  hidden: string[];
  image?: ShareImage;
}): Metadata {
  const { basePath, filters } = options;
  const refined = isRefined(filters, options.hidden);
  const canonical =
    !refined && filters.page > 1
      ? `${basePath}?page=${filters.page}`
      : basePath;
  const meta = pageMetadata({
    title: options.title,
    description:
      options.description ??
      `${options.title} chez La Sirène : matériel de pêche en Tunisie, livraison partout.`,
    path: canonical,
    image: options.image,
    noindex: refined,
  });
  return meta;
}
