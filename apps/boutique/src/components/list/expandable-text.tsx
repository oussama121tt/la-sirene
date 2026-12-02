'use client';

import { useLayoutEffect, useRef, useState } from 'react';

/** Trois lignes, puis « Lire la suite » qui déplie (si le texte est plus long). */
export function ExpandableText({ text }: { text: string }) {
  const paragraph = useRef<HTMLParagraphElement>(null);
  const [open, setOpen] = useState(false);
  const [long, setLong] = useState(false);

  useLayoutEffect(() => {
    const element = paragraph.current;
    if (element && !open) {
      setLong(element.scrollHeight > element.clientHeight + 1);
    }
  }, [text, open]);

  return (
    <div className="max-w-prose">
      <p
        ref={paragraph}
        id="intro-categorie"
        className={open ? undefined : 'line-clamp-3'}
      >
        {text}
      </p>
      {(long || open) && (
        <button
          type="button"
          aria-expanded={open}
          aria-controls="intro-categorie"
          onClick={() => setOpen(!open)}
          className="min-h-11 font-semibold text-brand-teal focus-visible:ring-2 focus-visible:ring-brand-teal"
        >
          {open ? 'Réduire' : 'Lire la suite'}
        </button>
      )}
    </div>
  );
}
