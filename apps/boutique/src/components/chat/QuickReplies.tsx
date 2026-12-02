'use client';

import { cn } from '@la-sirene/ui/cn';

export interface QuickRepliesProps {
  suggestions: string[];
  onPick: (text: string) => void;
  className?: string;
}

/** Questions suggérées, en pastilles défilantes, au début de la conversation. */
export function QuickReplies({
  suggestions,
  onPick,
  className,
}: QuickRepliesProps) {
  if (suggestions.length === 0) {
    return null;
  }

  return (
    <ul
      aria-label="Questions suggérées"
      className={cn(
        'flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden',
        className,
      )}
    >
      {suggestions.map((suggestion) => (
        <li key={suggestion} className="shrink-0">
          <button
            type="button"
            onClick={() => onPick(suggestion)}
            className="inline-flex min-h-11 items-center rounded-full border border-brand-teal bg-white px-4 text-sm font-semibold text-brand-navy transition-colors duration-150 ease-brand hover:bg-surface motion-reduce:transition-none"
          >
            {suggestion}
          </button>
        </li>
      ))}
    </ul>
  );
}
