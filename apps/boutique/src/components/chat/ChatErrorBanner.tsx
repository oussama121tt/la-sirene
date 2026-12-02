'use client';

import { cn } from '@la-sirene/ui/cn';
import { phoneHref } from '../../lib/shop';
import { useShop } from '../shop-provider';

export interface ChatErrorBannerProps {
  onRetry: () => void;
  className?: string;
}

/** Panne passagère : on peut réessayer ou appeler la boutique. */
export function ChatErrorBanner({ onRetry, className }: ChatErrorBannerProps) {
  const shop = useShop();
  return (
    <div
      role="alert"
      className={cn(
        'flex flex-wrap items-center gap-2 rounded-ui border border-brand-orange-dark bg-white p-3 text-sm text-brand-orange-dark',
        className,
      )}
    >
      <p className="min-w-0 flex-1 font-semibold">
        Le conseiller est momentanément indisponible.
      </p>
      <button
        type="button"
        onClick={onRetry}
        className="inline-flex min-h-11 items-center rounded-ui border border-brand-orange-dark px-3 font-semibold text-brand-orange-dark hover:bg-surface"
      >
        Réessayer
      </button>
      {shop.phone && (
        <a
          href={phoneHref(shop.phone)}
          className="inline-flex min-h-11 items-center rounded-ui bg-brand-navy px-3 font-semibold text-white"
        >
          Appeler la boutique
        </a>
      )}
    </div>
  );
}
