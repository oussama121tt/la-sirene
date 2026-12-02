import { cn } from './cn';

/**
 * Cercle d'une catégorie, tel que l'accueil de la boutique l'affichera.
 * L'aperçu de l'admin utilise ce même composant.
 */
export function CategoryCircle({
  src,
  alt = '',
  className,
  priority = false,
}: {
  src: string;
  alt?: string;
  className?: string;
  /** La première image visible : chargée sans attendre. */
  priority?: boolean;
}) {
  return (
    <span
      className={cn(
        'inline-block size-24 shrink-0 rounded-full bg-gradient-brand p-[3px]',
        className,
      )}
    >
      <img
        src={src}
        alt={alt}
        width={96}
        height={96}
        loading={priority ? 'eager' : 'lazy'}
        fetchPriority={priority ? 'high' : undefined}
        className="size-full rounded-full border-2 border-white object-cover"
      />
    </span>
  );
}
