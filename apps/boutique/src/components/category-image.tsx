import { CategoryCircle } from '@la-sirene/ui/category-circle';
import { cn } from '@la-sirene/ui/cn';

/** Image ronde d'une catégorie ; sans photo, l'initiale sur le dégradé. */
export function CategoryImage({
  image,
  name,
  className,
  priority,
}: {
  image: Record<string, string> | null;
  name: string;
  className?: string;
  priority?: boolean;
}) {
  if (image?.['400']) {
    return (
      <CategoryCircle
        src={image['400']}
        className={className}
        priority={priority}
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      className={cn(
        'inline-flex size-24 shrink-0 items-center justify-center rounded-full bg-gradient-brand p-[3px]',
        className,
      )}
    >
      <span className="flex size-full items-center justify-center rounded-full border-2 border-white bg-surface font-display text-2xl font-semibold text-brand-navy">
        {name.charAt(0).toUpperCase()}
      </span>
    </span>
  );
}
