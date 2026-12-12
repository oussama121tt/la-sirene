import { cn } from '@la-sirene/ui/cn';
import type { SocialData } from '../lib/api/types';

const NETWORKS = [
  {
    key: 'facebook',
    label: 'Facebook',
    path: 'M14 8.5V6.8c0-.8.2-1.3 1.4-1.3H17V2.2C16.7 2.2 15.8 2 14.7 2 12.3 2 10.8 3.5 10.8 6v2.5H8.3v3.3h2.5V22H14v-10.2h2.6l.4-3.3H14Z',
  },
  {
    key: 'instagram',
    label: 'Instagram',
    path: 'M7.5 2h9A5.5 5.5 0 0 1 22 7.5v9a5.5 5.5 0 0 1-5.5 5.5h-9A5.5 5.5 0 0 1 2 16.5v-9A5.5 5.5 0 0 1 7.5 2Zm0 2A3.5 3.5 0 0 0 4 7.5v9A3.5 3.5 0 0 0 7.5 20h9a3.5 3.5 0 0 0 3.5-3.5v-9A3.5 3.5 0 0 0 16.5 4h-9ZM12 7a5 5 0 1 1 0 10 5 5 0 0 1 0-10Zm0 2a3 3 0 1 0 0 6 3 3 0 0 0 0-6Zm5.3-3.3a1.2 1.2 0 1 1 0 2.4 1.2 1.2 0 0 1 0-2.4Z',
  },
  {
    key: 'tiktok',
    label: 'TikTok',
    path: 'M16.6 2h-3.1v12.7a2.7 2.7 0 1 1-2.7-2.7c.3 0 .5 0 .8.1V8.9a5.8 5.8 0 1 0 5 5.7V8.3a7.5 7.5 0 0 0 4.4 1.4V6.6A4.4 4.4 0 0 1 16.6 2Z',
  },
] as const;

/**
 * Les réseaux sociaux saisis dans les réglages (https seulement, vérifié par
 * l'API). Un réseau sans adresse n'est pas affiché ; aucun, rien du tout.
 * Liens externes : `noopener noreferrer`, ouverts dans un nouvel onglet.
 */
export function SocialLinks({
  social,
  className,
  tone = 'dark',
}: {
  social?: SocialData | null;
  className?: string;
  /** « light » : icônes claires, pour le pied de page sombre. */
  tone?: 'dark' | 'light';
}) {
  const links = NETWORKS.filter(({ key }) => social?.[key]);
  if (!social || links.length === 0) {
    return null;
  }
  return (
    <ul
      aria-label="Nos réseaux sociaux"
      className={cn('flex gap-3', className)}
    >
      {links.map(({ key, label, path }) => (
        <li key={key}>
          <a
            href={social[key]!}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`${label} (nouvel onglet)`}
            className={cn(
              'grid size-11 place-items-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2',
              tone === 'light'
                ? 'bg-white/15 text-white hover:bg-white/25 focus-visible:outline-white'
                : 'bg-brand-navy text-white hover:opacity-90 focus-visible:outline-brand-teal',
            )}
          >
            <svg
              viewBox="0 0 24 24"
              className="size-5"
              fill="currentColor"
              aria-hidden="true"
            >
              <path d={path} />
            </svg>
          </a>
        </li>
      ))}
    </ul>
  );
}
