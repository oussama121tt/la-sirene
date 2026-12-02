import { EmptyState } from '../catalogue/EmptyState';
import { CartIcon } from './icons';

export interface EmptyCartProps {
  className?: string;
}

/** Panier vide : une seule action, revenir au catalogue. */
export function EmptyCart({ className }: EmptyCartProps) {
  return (
    <EmptyState
      className={className}
      icon={<CartIcon />}
      title="Votre panier est vide"
      description="Découvrez nos cannes, moulinets et leurres."
      action={{ label: 'Voir les produits', href: '/' }}
    />
  );
}
