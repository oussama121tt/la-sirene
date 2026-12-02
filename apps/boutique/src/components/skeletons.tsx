import { Skeleton } from '@la-sirene/ui/skeleton';
import { ProductCardSkeleton } from './catalogue/ProductCardSkeleton';
import { ProductGrid } from './catalogue/ProductGrid';

/** Titre et grille de produits en attente. */
export function ProductsLoading() {
  return (
    <div role="status" className="space-y-4">
      <span className="sr-only">Chargement…</span>
      <Skeleton className="h-8 w-1/2" />
      <ProductGrid>
        {Array.from({ length: 8 }, (_, index) => (
          <li key={index}>
            <ProductCardSkeleton />
          </li>
        ))}
      </ProductGrid>
    </div>
  );
}

/** La page d'accueil en attente : recherche, bannière, première rangée. */
export function HomeLoading() {
  return (
    <div role="status" className="space-y-8">
      <span className="sr-only">Chargement…</span>
      <Skeleton className="h-12 w-full" />
      <Skeleton className="h-52 w-full" />
      <div className="flex gap-3 overflow-hidden">
        {Array.from({ length: 4 }, (_, index) => (
          <Skeleton key={index} className="size-24 shrink-0 rounded-full" />
        ))}
      </div>
      <div className="grid grid-cols-2 gap-3">
        <ProductCardSkeleton />
        <ProductCardSkeleton />
      </div>
    </div>
  );
}

/** La liste des catégories en attente. */
export function CategoriesLoading() {
  return (
    <div role="status" className="space-y-6">
      <span className="sr-only">Chargement…</span>
      <Skeleton className="h-8 w-1/2" />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <Skeleton key={index} className="mx-auto size-24 rounded-full" />
        ))}
      </div>
      {Array.from({ length: 4 }, (_, index) => (
        <Skeleton key={index} className="h-16 w-full" />
      ))}
    </div>
  );
}
