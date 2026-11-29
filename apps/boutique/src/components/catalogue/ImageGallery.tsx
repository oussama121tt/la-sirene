'use client';

import { cn } from '@la-sirene/ui/cn';
import { useCallback, useEffect, useRef, useState } from 'react';
import { GalleryLightbox } from './GalleryLightbox';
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
  const opener = useRef<HTMLButtonElement | null>(null);
  const [index, setIndex] = useState(0);
  // Image ouverte en grand, ou null.
  const [openAt, setOpenAt] = useState<number | null>(null);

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
  }, [multiple, images]);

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

  const closeLightbox = () => {
    setOpenAt(null);
    opener.current?.focus();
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
              onClick={(event) => {
                opener.current = event.currentTarget;
                setOpenAt(position);
              }}
              aria-label={`Agrandir l’image ${position + 1} sur ${images.length}`}
              className="block size-full focus-visible:-outline-offset-3"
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
              key={`${image.urls['400']}-${position}`}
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
            <li key={`${image.urls['400']}-${position}`} className="shrink-0">
              <button
                type="button"
                onClick={() => show(position)}
                aria-label={`Voir l’image ${position + 1} sur ${images.length}`}
                aria-current={position === index ? 'true' : undefined}
                className={cn(
                  'block size-16 overflow-hidden rounded-ui border-2 bg-surface focus-visible:-outline-offset-3',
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

      {openAt !== null && (
        <GalleryLightbox
          images={images}
          productName={productName}
          startAt={openAt}
          onClose={closeLightbox}
        />
      )}
    </div>
  );
}
