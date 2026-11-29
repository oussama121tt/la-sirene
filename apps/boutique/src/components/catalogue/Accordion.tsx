import { cn } from '@la-sirene/ui/cn';
import type { ReactNode } from 'react';

export interface AccordionItem {
  id: string;
  title: string;
  content: ReactNode;
  defaultOpen?: boolean;
}

export interface AccordionProps {
  items: AccordionItem[];
  className?: string;
}

/** Accordéon natif : <details> fonctionne sans JavaScript. */
export function Accordion({ items, className }: AccordionProps) {
  return (
    <div className={cn('border-t border-line', className)}>
      {items.map((item) => (
        <details
          key={item.id}
          open={item.defaultOpen || undefined}
          className="group border-b border-line"
        >
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 py-3 font-semibold text-brand-navy focus-visible:ring-2 focus-visible:ring-brand-teal [&::-webkit-details-marker]:hidden">
            {item.title}
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              className="size-5 shrink-0 fill-none stroke-current stroke-2 transition-transform duration-200 ease-brand group-open:rotate-180 motion-reduce:transition-none"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M6 9l6 6 6-6" />
            </svg>
          </summary>
          <div className="pb-4 text-ink">{item.content}</div>
        </details>
      ))}
    </div>
  );
}
