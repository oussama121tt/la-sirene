import { cn } from '@la-sirene/ui/cn';
import type { ReactNode } from 'react';

export interface ProductGridProps {
  /** Des éléments de liste : chaque carte est enveloppée dans un <li>. */
  children: ReactNode;
  className?: string;
}

/** Grille de produits : deux colonnes sur téléphone, cinq sur grand écran. */
export function ProductGrid({ children, className }: ProductGridProps) {
  return (
    <ul
      className={cn(
        'grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 lg:gap-5 xl:grid-cols-5',
        className,
      )}
    >
      {children}
    </ul>
  );
}
