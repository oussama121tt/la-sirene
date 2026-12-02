'use client';

import { cn } from '@la-sirene/ui/cn';
import { useRouter } from 'next/navigation';
import { hasAdminHistory } from '../lib/nav-history';
import { canLeave } from '../lib/use-leave-guard';

/**
 * « ← Retour » : revient à la page précédente de l'admin si elle existe, sinon
 * va à la page de repli que chaque page choisit.
 */
export function BackLink({
  fallback,
  className,
}: {
  fallback: string;
  className?: string;
}) {
  const router = useRouter();
  return (
    <button
      type="button"
      onClick={() => {
        // Le retour du navigateur passe par la garde des formulaires ; la page
        // de repli, non : on la consulte ici.
        if (hasAdminHistory()) {
          router.back();
        } else if (canLeave()) {
          router.push(fallback);
        }
      }}
      className={cn(
        'inline-flex min-h-11 items-center rounded-ui px-3 font-semibold text-brand-teal hover:opacity-80',
        className,
      )}
    >
      <span aria-hidden="true">←&nbsp;</span>
      Retour
    </button>
  );
}
