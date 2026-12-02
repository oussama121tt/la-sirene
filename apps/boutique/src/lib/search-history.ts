// Les recherches récentes, gardées dans le navigateur de l'utilisateur. Le
// stockage peut être absent ou refusé (navigation privée, données bloquées) :
// chaque accès est protégé et la recherche marche sans.
const KEY = 'recherches-recentes';
export const MAX_RECENT = 5;

function storage(): Storage | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    return null;
  }
}

export function getRecentSearches(): string[] {
  try {
    const raw = storage()?.getItem(KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed)
      ? parsed
          .filter((entry): entry is string => typeof entry === 'string')
          .slice(0, MAX_RECENT)
      : [];
  } catch {
    return [];
  }
}

/** Ajoute en tête ; une même recherche (sans tenir compte de la casse) ne reste qu'une fois. */
export function addRecentSearch(query: string): string[] {
  const text = query.trim().slice(0, 100);
  if (text.length < 2) {
    return getRecentSearches();
  }
  const next = [
    text,
    ...getRecentSearches().filter(
      (entry) => entry.toLowerCase() !== text.toLowerCase(),
    ),
  ].slice(0, MAX_RECENT);
  try {
    storage()?.setItem(KEY, JSON.stringify(next));
  } catch {
    // Refusé : la liste de cette visite suffit.
  }
  return next;
}

export function clearRecentSearches(): void {
  try {
    storage()?.removeItem(KEY);
  } catch {
    // Rien à effacer si le stockage est inaccessible.
  }
}
