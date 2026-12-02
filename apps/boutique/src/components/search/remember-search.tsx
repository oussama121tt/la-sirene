'use client';

import { useEffect } from 'react';
import { addRecentSearch } from '../../lib/search-history';

/** Garde la recherche affichée dans « Recherches récentes ». */
export function RememberSearch({ query }: { query: string }) {
  useEffect(() => {
    addRecentSearch(query);
  }, [query]);
  return null;
}
