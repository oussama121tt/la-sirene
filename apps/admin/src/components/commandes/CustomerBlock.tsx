import { cn } from '@la-sirene/ui/cn';
import { formatTunisianPhone } from '@la-sirene/format/phone';

export interface CustomerBlockProps {
  customerName: string;
  phone: string;
  email?: string | null;
  governorate: string;
  city: string;
  address: string;
  note?: string | null;
  /** Compte client, si la commande en a un. */
  hasAccount?: boolean;
  className?: string;
}

/** Coordonnées du client et adresse de livraison de la commande. */
export function CustomerBlock({
  customerName,
  phone,
  email,
  governorate,
  city,
  address,
  note,
  hasAccount = false,
  className,
}: CustomerBlockProps) {
  return (
    <section className={cn('space-y-2', className)}>
      <h2 className="font-display text-heading font-semibold text-brand-navy">
        Client
      </h2>
      <dl className="space-y-1 text-sm text-ink">
        <div className="flex flex-wrap items-baseline gap-2">
          <dt className="sr-only">Nom</dt>
          <dd className="font-semibold">{customerName}</dd>
          {hasAccount && (
            <span className="rounded-full bg-brand-teal/15 px-2 py-0.5 text-xs font-semibold text-brand-teal">
              Compte client
            </span>
          )}
        </div>
        <div>
          <dt className="sr-only">Téléphone</dt>
          <dd>
            <a
              href={`tel:+216${phone}`}
              className="underline-offset-2 hover:underline"
            >
              {formatTunisianPhone(phone)}
            </a>
          </dd>
        </div>
        {email && (
          <div>
            <dt className="sr-only">E-mail</dt>
            <dd>
              <a
                href={`mailto:${email}`}
                className="underline-offset-2 hover:underline"
              >
                {email}
              </a>
            </dd>
          </div>
        )}
        <div>
          <dt className="sr-only">Adresse de livraison</dt>
          <dd>
            {governorate} · {address}, {city}
          </dd>
        </div>
        {note && (
          <div>
            <dt className="font-semibold">Note du client</dt>
            <dd>{note}</dd>
          </div>
        )}
      </dl>
    </section>
  );
}
