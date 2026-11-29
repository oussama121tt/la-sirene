'use client';

import { cn } from '@la-sirene/ui/cn';
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
} from 'react';
import { ProductImagePlaceholder } from './ProductCard';
import type { ProductImage } from './types';

export interface ImageGalleryProps {
  images: ProductImage[];
  productName: string;
  className?: string;
}

const MAIN_SIZES = '(min-width: 1024px) 40vw, 100vw';
const THUMBNAIL_SIZES = '64px';

/** Galerie : défilement au doigt sur téléphone, miniatures à partir de 1024 px. */
export function ImageGallery({
  images,
  productName,
  className,
}: ImageGalleryProps) {
  const track = useRef<HTMLDivElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLButtonElement | null>(null);
  const [index, setIndex] = useState(0);
  const [lightbox, setLightbox] = useState(0);
  const [isOpen, setIsOpen] = useState(false);

  const multiple = images.length > 1;

  // Le point actif suit le défilement de la galerie.
  useEffect(() => {
    const element = track.current;
    if (!element || !multiple) {
      return;
    }
    if (typeof IntersectionObserver === 'undefined') {
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const slide = entry.target as HTMLElement;
            setIndex(Number(slide.dataset.index ?? 0));
          }
        }
      },
      { root: element, threshold: 0.6 },
    );
    element
      .querySelectorAll<HTMLElement>('[data-index]')
      .forEach((slide) => observer.observe(slide));
    return () => observer.disconnect();
  }, [multiple]);

  const show = useCallback((next: number) => {
    const element = track.current;
    setIndex(next);
    if (!element) {
      return;
    }
    if (typeof element.scrollTo === 'function') {
      // Douceur gérée en CSS, coupée si « mouvement réduit ».
      element.scrollTo({ left: element.clientWidth * next });
    } else {
      element.scrollLeft = element.clientWidth * next;
    }
  }, []);

  function openLightbox(at: number, trigger: HTMLButtonElement) {
    opener.current = trigger;
    setLightbox(at);
    setIsOpen(true);
    dialog.current?.showModal();
  }

  const closeLightbox = () => {
    dialog.current?.close();
    setIsOpen(false);
    opener.current?.focus();
  };

  const onDialogKeyDown = (event: KeyboardEvent<HTMLDialogElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      closeLightbox();
    }
  };

  const onDialogClick = (event: MouseEvent<HTMLDialogElement>) => {
    if (event.target === event.currentTarget) {
      closeLightbox();
    }
  };

  if (images.length === 0) {
    return (
      <div
        className={cn(
          'aspect-square w-full overflow-hidden rounded-ui border border-line bg-surface',
          className,
        )}
      >
        <ProductImagePlaceholder />
      </div>
    );
  }

  const current = images[lightbox];

  return (
    <div className={cn('min-w-0', className)}>
      <div
        ref={track}
        className="relative flex snap-x snap-mandatory overflow-x-auto scroll-smooth rounded-ui border border-line bg-surface [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {images.map((image, position) => (
          <div
            key={`${image.urls['400']}-${position}`}
            data-index={position}
            className="aspect-square w-full shrink-0 snap-start"
          >
            <button
              type="button"
              onClick={(event) =>
                openLightbox(position, event.currentTarget)
              }
              aria-label={`Agrandir l’image ${position + 1} sur ${images.length}`}
              className="block size-full focus-visible:ring-2 focus-visible:ring-brand-teal"
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- images déjà redimensionnées par l'API */}
              <img
                src={image.urls['800']}
                srcSet={`${image.urls['400']} 400w, ${image.urls['800']} 800w, ${image.urls['1600']} 1600w`}
                sizes={MAIN_SIZES}
                alt={image.alt}
                width={image.width}
                height={image.height}
                loading={position === 0 ? 'eager' : 'lazy'}
                fetchPriority={position === 0 ? 'high' : undefined}
                decoding="async"
                className="size-full object-cover"
              />
            </button>
          </div>
        ))}
      </div>

      {multiple && (
        <div
          aria-hidden="true"
          className="mt-3 flex justify-center gap-2 lg:hidden"
        >
          {images.map((image, position) => (
            <span
              key={image.urls['400']}
              className={cn(
                'size-2 rounded-full',
                position === index ? 'bg-brand-teal' : 'bg-line',
              )}
            />
          ))}
        </div>
      )}

      {multiple && (
        <ul className="mt-3 hidden gap-2 overflow-x-auto pb-1 [scrollbar-width:thin] lg:flex">
          {images.map((image, position) => (
            <li key={image.urls['400']} className="shrink-0">
              <button
                type="button"
                onClick={() => show(position)}
                aria-label={`Voir l’image ${position + 1} sur ${images.length}`}
                aria-current={position === index ? 'true' : undefined}
                className={cn(
                  'block size-16 overflow-hidden rounded-ui border-2 bg-surface focus-visible:ring-2 focus-visible:ring-brand-teal',
                  position === index
                    ? 'border-brand-teal'
                    : 'border-transparent',
                )}
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- images déjà redimensionnées par l'API */}
                <img
                  src={image.urls['400']}
                  srcSet={`${image.urls['400']} 400w, ${image.urls['800']} 800w, ${image.urls['1600']} 1600w`}
                  alt=""
                  width={image.width}
                  height={image.height}
                  sizes={THUMBNAIL_SIZES}
                  loading="lazy"
                  decoding="async"
                  className="size-full object-cover"
                />
              </button>
            </li>
          ))}
        </ul>
      )}

      <dialog
        ref={dialog}
        aria-label={`Images de ${productName}`}
        onClose={() => {
          setIsOpen(false);
          opener.current?.focus();
        }}
        onKeyDown={onDialogKeyDown}
        onClick={onDialogClick}
        className="h-dvh max-h-dvh w-full max-w-none bg-ink/95 p-4 text-white backdrop:bg-ink/90"
      >
        {isOpen && current && (
          <div className="flex h-full flex-col">
            <div className="flex items-center justify-between gap-2">
              {multiple ? (
                <p aria-live="polite" className="text-sm font-semibold">
                  {lightbox + 1} / {images.length}
                </p>
              ) : (
                <span />
              )}
              <button
                type="button"
                onClick={closeLightbox}
                aria-label="Fermer"
                className="inline-flex size-11 items-center justify-center rounded-full border border-white/40 hover:opacity-80 focus-visible:ring-2 focus-visible:ring-brand-teal"
              >
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  className="size-6 fill-none stroke-current stroke-2"
                  strokeLinecap="round"
                >
                  <path d="M6 6l12 12M18 6L6 18" />
                </svg>
              </button>
            </div>

            <div className="relative flex min-h-0 flex-1 items-center justify-center gap-2 py-2">
              {multiple && (
                <button
                  type="button"
                  onClick={() =>
                    setLightbox(
                      (lightbox - 1 + images.length) % images.length,
                    )
                  }
                  aria-label="Précédent"
                  className="inline-flex size-11 shrink-0 items-center justify-center rounded-full border border-white/40 hover:opacity-80 focus-visible:ring-2 focus-visible:ring-brand-teal"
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
              )}

              {/* eslint-disable-next-line @next/next/no-img-element -- images déjà redimensionnées par l'API */}
              <img
                src={current.urls['1600']}
                alt={current.alt}
                width={current.width}
                height={current.height}
                decoding="async"
                className="max-h-full min-h-0 max-w-full object-contain"
              />

              {multiple && (
                <button
                  type="button"
                  onClick={() => setLightbox((lightbox + 1) % images.length)}
                  aria-label="Suivant"
                  className="inline-flex size-11 shrink-0 items-center justify-center rounded-full border border-white/40 hover:opacity-80 focus-visible:ring-2 focus-visible:ring-brand-teal"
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
              )}
            </div>
          </div>
        )}
      </dialog>
    </div>
  );
}
