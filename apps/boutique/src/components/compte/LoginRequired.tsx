import Link from 'next/link';
import { cn } from '@la-sirene/ui/cn';

export interface LoginRequiredProps {
  /** Page demandée, conservée après la connexion. */
  nextHref: string;
  className?: string;
}

/** Invitation à se connecter avant d'afficher des données personnelles. */
export function LoginRequired({ nextHref, className }: LoginRequiredProps) {
  const href = `/connexion?suite=${encodeURIComponent(nextHref)}`;

  return (
    <section
      className={cn(
        'space-y-3 rounded-ui border border-line bg-white p-6 text-center',
        className,
      )}
    >
      <h2 className="font-display text-heading font-semibold text-brand-navy">
        Connectez-vous pour voir vos commandes
      </h2>
      <p className="text-sm text-stock-order">
        Vos commandes et vos adresses sont liées à votre numéro de téléphone.
      </p>
      <Link
        href={href}
        className="inline-flex min-h-12 items-center justify-center rounded-ui bg-brand-navy px-5 font-semibold text-white transition-transform active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-brand-teal"
      >
        Se connecter
      </Link>
    </section>
  );
}
