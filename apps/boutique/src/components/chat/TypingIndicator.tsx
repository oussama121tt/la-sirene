import { cn } from '@la-sirene/ui/cn';

export interface TypingIndicatorProps {
  className?: string;
}

/** Trois points qui respirent, pendant que la réponse se prépare. */
export function TypingIndicator({ className }: TypingIndicatorProps) {
  return (
    <p
      role="status"
      aria-label="Le conseiller écrit"
      className={cn(
        'inline-flex w-fit items-center rounded-ui border border-line bg-white px-3 py-2',
        className,
      )}
    >
      <span aria-hidden="true" className="flex items-center gap-1">
        {[0, 1, 2].map((index) => (
          <span
            key={index}
            className="size-2 animate-pulse rounded-full bg-stock-order motion-reduce:animate-none"
            style={{ animationDelay: `${index * 140}ms` }}
          />
        ))}
      </span>
    </p>
  );
}
