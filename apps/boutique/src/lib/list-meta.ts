import type { Metadata } from 'next';
import { isRefined, type ListFilters } from './list-query';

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
}): Metadata {
  const { basePath, filters } = options;
  const refined = isRefined(filters, options.hidden);
  return {
    title: options.title,
    description: options.description,
    alternates: {
      canonical:
        !refined && filters.page > 1
          ? `${basePath}?page=${filters.page}`
          : basePath,
    },
    ...(refined ? { robots: { index: false, follow: true } } : {}),
  };
}
