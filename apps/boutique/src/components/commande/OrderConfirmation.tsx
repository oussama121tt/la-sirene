import { buttonVariants } from '@la-sirene/ui/button';
import { cn } from '@la-sirene/ui/cn';
import Link from 'next/link';
import { formatTunisianPhone } from '../../lib/commande/phone';
import { CheckIcon } from './icons';
import './animations.css';

export interface OrderConfirmationProps {
  orderNumber: string;
  /** 8 chiffres, sans indicatif. */
  phone: string;
  trackHref: string;
  className?: string;
}

/** Confirmation d'une commande enregistrée. */
export function OrderConfirmation({
  orderNumber,
  phone,
  trackHref,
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
      <p className="max-w-prose text-sm text-stock-order">
        Vous recevrez aussi un SMS de confirmation.
      </p>

      <div className="mt-2 flex w-full flex-col gap-2 sm:flex-row sm:justify-center">
        <Link
          href={trackHref}
          className={cn(buttonVariants({ fullWidth: true }), 'sm:w-auto')}
        >
          Suivre ma commande
        </Link>
        <Link
          href="/"
          className={cn(
            buttonVariants({ variant: 'secondary', fullWidth: true }),
            'sm:w-auto',
          )}
        >
          Continuer mes achats
        </Link>
      </div>
    </section>
  );
}
