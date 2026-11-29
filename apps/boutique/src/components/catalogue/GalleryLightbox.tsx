'use client';

import { cn } from '@la-sirene/ui/cn';
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Icon } from './icons';
import type { ProductImage } from './types';

const ROUND_BUTTON =
  'inline-flex size-11 shrink-0 items-center justify-center rounded-full border border-white/40 hover:opacity-80';

const ARROW = 'absolute top-1/2 z-10 -translate-y-1/2 bg-ink/70';

export interface GalleryLightboxProps {
  images: ProductImage[];
  productName: string;
  startAt: number;
  onClose: () => void;
}

/**
 * Visionneuse plein écran. Montée seulement quand elle est ouverte : le
 * `<dialog>` modal place alors le focus sur « Fermer » et l'y retient.
 * Échap, les flèches du clavier et un toucher hors de l'image fonctionnent.
 */
export function GalleryLightbox({
  images,
  productName,
  startAt,
  onClose,
}: GalleryLightboxProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [index, setIndex] = useState(startAt);
  const multiple = images.length > 1;
  const current = images[index] ?? images[0];

  useEffect(() => {
    // En développement, React monte deux fois : ne pas rouvrir.
    if (dialog.current && !dialog.current.open) {
      dialog.current.showModal();
    }
  }, []);

  const close = () => dialog.current?.close();
  const move = (step: 1 | -1) =>
    setIndex((value) => (value + step + images.length) % images.length);

  const onKeyDown = (event: KeyboardEvent<HTMLDialogElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      close();
    } else if (multiple && event.key === 'ArrowLeft') {
      move(-1);
    } else if (multiple && event.key === 'ArrowRight') {
      move(1);
    }
  };

  return (
    <dialog
      ref={dialog}
      aria-label={`Images de ${productName}`}
      onClose={onClose}
      onKeyDown={onKeyDown}
      className="h-dvh max-h-dvh w-full max-w-none bg-ink/95 p-4 text-white backdrop:bg-ink/90"
    >
      <div className="flex h-full flex-col">
        <div className="flex items-center justify-between gap-2">
          <p aria-live="polite" className="text-sm font-semibold">
            {multiple && `${index + 1} / ${images.length}`}
          </p>
          <button
            type="button"
            onClick={close}
            aria-label="Fermer"
            className={ROUND_BUTTON}
          >
            <Icon name="close" className="size-6" />
          </button>
        </div>

        {/* Flèches posées sur les bords : l'image garde toute la largeur. */}
        <div
          data-testid="lightbox-stage"
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              close();
            }
          }}
          className="relative flex min-h-0 flex-1 items-center justify-center py-2"
        >
          {multiple && (
            <button
              type="button"
              onClick={() => move(-1)}
              aria-label="Précédent"
              className={cn(ROUND_BUTTON, ARROW, 'left-0')}
            >
              <Icon name="previous" />
            </button>
          )}

          {current && (
            // eslint-disable-next-line @next/next/no-img-element -- images déjà redimensionnées par l'API
            <img
              src={current.urls['1600']}
              alt={current.alt}
              width={current.width}
              height={current.height}
              decoding="async"
              className="h-auto max-h-full min-h-0 w-auto min-w-0 max-w-full object-contain"
            />
          )}

          {multiple && (
            <button
              type="button"
              onClick={() => move(1)}
              aria-label="Suivant"
              className={cn(ROUND_BUTTON, ARROW, 'right-0')}
            >
              <Icon name="next" />
            </button>
          )}
        </div>
      </div>
    </dialog>
  );
}
