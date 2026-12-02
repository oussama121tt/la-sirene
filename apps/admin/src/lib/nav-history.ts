'use client';

// Combien de pages de l'admin ont été vues depuis le chargement : « Retour »
// revient en arrière seulement s'il y a une page précédente de l'admin.
import { usePathname } from 'next/navigation';
import { useEffect } from 'react';

let pagesSeen = 0;
let lastPath: string | null = null;

export const hasAdminHistory = () => pagesSeen > 1;

/** À appeler une fois, dans la structure commune des pages protégées. */
export function useTrackNavigation() {
  const pathname = usePathname();
  useEffect(() => {
    if (pathname !== lastPath) {
      lastPath = pathname;
      pagesSeen += 1;
    }
  }, [pathname]);
}

/** Pour les tests. */
export function resetNavigation() {
  pagesSeen = 0;
  lastPath = null;
}
