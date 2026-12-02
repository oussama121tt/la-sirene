import { useId } from 'react';
import { cn } from '@la-sirene/ui/cn';

export interface PaymentMethodProps {
  className?: string;
}

/** Un seul moyen de paiement : en espèces à la livraison. */
export function PaymentMethod({ className }: PaymentMethodProps) {
  const id = useId();
  const descriptionId = useId();

  return (
    <div
      role="radiogroup"
      aria-label="Moyen de paiement"
      className={cn('min-w-0', className)}
    >
      <label
        htmlFor={id}
        className="flex min-h-11 cursor-pointer items-start gap-3 rounded-ui border-2 border-brand-teal bg-white p-4"
      >
        <input
          id={id}
          type="radio"
          name="moyen-paiement"
          defaultChecked
          aria-describedby={descriptionId}
          className="peer sr-only"
        />
        <span
          aria-hidden="true"
          className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border-2 border-brand-teal bg-white peer-checked:[&>span]:scale-100 peer-focus-visible:ring-2 peer-focus-visible:ring-brand-teal peer-focus-visible:ring-offset-2"
        >
          <span className="size-2.5 scale-0 rounded-full bg-brand-teal transition-transform duration-150 ease-brand peer-checked:[&>span]:scale-100 motion-reduce:transition-none" />
        </span>
        <span className="min-w-0">
          <span className="block font-semibold text-brand-navy">
            Paiement à la livraison
          </span>
          <span
            id={descriptionId}
            className="mt-1 block text-sm text-stock-order"
          >
            Vous payez en espèces au livreur, à la réception de votre colis.
          </span>
        </span>
      </label>
    </div>
  );
}
