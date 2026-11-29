'use client';

import { cn } from '@la-sirene/ui/cn';
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { SectionHeader } from './SectionHeader';

export interface HorizontalScrollerProps {
  title: string;
  href?: string;
  /** Des éléments de liste : chaque enfant est une carte. */
  children: ReactNode;
  ariaLabel: string;
  className?: string;
}

/**
 * Rangée de cartes qui défile horizontalement.
 * Sur téléphone, la carte suivante dépasse pour montrer qu'on peut faire défiler.
 */
export function HorizontalScroller({
  title,
  href,
  children,
  ariaLabel,
  className,
}: HorizontalScrollerProps) {
  const list = useRef<HTMLUListElement>(null);
  const frame = useRef(0);
  const [atStart, setAtStart] = useState(true);
  const [atEnd, setAtEnd] = useState(true);

  const update = useCallback(() => {
    const element = list.current;
    if (!element) {
      return;
    }
    setAtStart(element.scrollLeft <= 1);
    setAtEnd(
      element.scrollLeft + element.clientWidth >= element.scrollWidth - 1,
    );
  }, []);

  useEffect(() => {
    const element = list.current;
    if (!element) {
      return;
    }
    const onScroll = () => {
      cancelAnimationFrame(frame.current);
      frame.current = requestAnimationFrame(update);
    };
    update();
    element.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      element.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      cancelAnimationFrame(frame.current);
    };
  }, [update, children]);

  const scrollByPage = (direction: 1 | -1) => {
    const element = list.current;
    if (!element) {
      return;
    }
    if (typeof element.scrollBy === 'function') {
      // Douceur gérée en CSS, coupée si « mouvement réduit ».
      element.scrollBy({ left: direction * element.clientWidth });
    } else {
      element.scrollLeft += direction * element.clientWidth;
    }
  };

  return (
    <section className={cn('min-w-0', className)}>
      <SectionHeader title={title} href={href} />

      <div className="relative mt-3">
        <ul
          ref={list}
          tabIndex={0}
          aria-label={ariaLabel}
          className="relative flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-smooth pb-2 [scrollbar-width:none] focus-visible:ring-2 focus-visible:ring-brand-teal [&::-webkit-scrollbar]:hidden [&>li]:w-[42%] [&>li]:shrink-0 [&>li]:snap-start sm:[&>li]:w-[30%] lg:[&>li]:w-[23%]"
        >
          {children}
        </ul>

        <button
          type="button"
          aria-label="Précédent"
          disabled={atStart}
          onClick={() => scrollByPage(-1)}
          className="absolute top-1/2 left-1 hidden size-11 -translate-y-1/2 items-center justify-center rounded-full border border-line bg-white text-brand-navy shadow-sm hover:opacity-80 focus-visible:ring-2 focus-visible:ring-brand-teal disabled:pointer-events-none disabled:opacity-40 lg:flex"
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            className="size-5 fill-none stroke-current stroke-2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M15 5l-7 7 7 7" />
          </svg>
        </button>

        <button
          type="button"
          aria-label="Suivant"
          disabled={atEnd}
          onClick={() => scrollByPage(1)}
          className="absolute top-1/2 right-1 hidden size-11 -translate-y-1/2 items-center justify-center rounded-full border border-line bg-white text-brand-navy shadow-sm hover:opacity-80 focus-visible:ring-2 focus-visible:ring-brand-teal disabled:pointer-events-none disabled:opacity-40 lg:flex"
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            className="size-5 fill-none stroke-current stroke-2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M9 5l7 7-7 7" />
          </svg>
        </button>
      </div>
    </section>
  );
}
