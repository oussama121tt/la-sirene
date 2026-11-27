'use client';

import { useLayoutEffect, useRef, type ComponentProps } from 'react';

/**
 * Zone de texte d'au moins 2 lignes, qui grandit pour montrer tout le texte.
 * La hauteur passe par le DOM (permis par la CSP, et sur tous les navigateurs).
 */
export function AutoTextarea({
  value,
  onValueChange,
  ...props
}: Omit<ComponentProps<'textarea'>, 'value' | 'onChange' | 'rows'> & {
  value: string;
  onValueChange: (value: string) => void;
}) {
  const field = useRef<HTMLTextAreaElement>(null);

  useLayoutEffect(() => {
    const element = field.current!;
    const resize = () => {
      element.style.height = 'auto';
      // Les bordures s'ajoutent à la hauteur du contenu.
      const border = element.offsetHeight - element.clientHeight;
      element.style.height = `${element.scrollHeight + border}px`;
    };
    resize();
    window.addEventListener('resize', resize);
    return () => window.removeEventListener('resize', resize);
  }, [value]);

  return (
    <textarea
      ref={field}
      rows={2}
      value={value}
      // Un texte alternatif tient en une phrase : pas de retour à la ligne.
      onChange={(event) =>
        onValueChange(event.target.value.replace(/[\r\n]+/g, ' '))
      }
      className="block w-full resize-none overflow-hidden rounded-ui border border-ink/60 bg-white px-2 py-2 text-base"
      {...props}
    />
  );
}
