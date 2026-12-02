import { buttonVariants } from '@la-sirene/ui/button';
import { cn } from '@la-sirene/ui/cn';
import Link from 'next/link';
import { formatTunisianPhone } from '@la-sirene/format/phone';
import { CheckIcon } from './icons';
import './animations.css';

export interface OrderConfirmationProps {
  orderNumber: string;
  /** 8 chiffres, sans indicatif. */
  phone: string;
  /** E-mail donné à la commande (facultatif) : il reçoit les étapes. */
  email?: string | null;
  /** Vrai si le client est connecté : pas de proposition de compte. */
  loggedIn?: boolean;
  className?: string;
}

/** Confirmation d'une commande enregistrée. */
export function OrderConfirmation({
  orderNumber,
  phone,
  email = null,
  loggedIn = false,
  className,
}: OrderConfirmationProps) {
  return (
    <section
      className={cn(
        'flex flex-col items-center gap-4 rounded-ui border border-line bg-white px-4 py-8 text-center',
        className,
      )}
    >
      <span className="commande-check-pop flex size-16 items-center justify-center rounded-full bg-stock-available text-white">
        <CheckIcon className="size-8" />
      </span>

      <h2 className="text-title font-semibold text-brand-navy">
        Merci, votre commande est enregistrée
      </h2>

      <p className="font-display text-heading font-semibold text-brand-navy">
        Commande n° {orderNumber}
      </p>

      <p className="max-w-prose text-ink">
        Nous vous appellerons au {formatTunisianPhone(phone)} pour confirmer la
        livraison.
      </p>
      {email && (
        <p className="max-w-prose text-sm text-stock-order">
          Un e-mail de confirmation est envoyé à <strong>{email}</strong>, puis
          à chaque étape de votre commande.
        </p>
      )}

      <div className="mt-2 flex w-full flex-col gap-2 sm:flex-row sm:justify-center">
        <Link
          href="/"
          className={cn(buttonVariants({ fullWidth: true }), 'sm:w-auto')}
        >
          Continuer mes achats
        </Link>
        {!loggedIn && (
          <Link
            href={
              email
                ? `/inscription?email=${encodeURIComponent(email)}`
                : '/inscription'
            }
            className={cn(
              buttonVariants({ variant: 'secondary', fullWidth: true }),
              'sm:w-auto',
            )}
          >
            Créer un compte pour retrouver vos commandes
          </Link>
        )}
      </div>
    </section>
  );
}
