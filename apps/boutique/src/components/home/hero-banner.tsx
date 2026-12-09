'use client';

import { useId, useState } from 'react';
import type { HomeData } from '../../lib/api/types';

type HeroPhoto = NonNullable<HomeData['hero']>[number];

/** Secondes par photo, et durée du fondu (voir globals.css). */
const SLIDE_SECONDS = 6;
const FADE_SECONDS = 1.5;

/**
 * Photos de la bannière, décoratives : le titre dit déjà ce qu'il y a à
 * savoir, donc `alt=""` et tout le bloc est masqué aux lecteurs d'écran.
 * Le défilement se met en pause au survol, quand le focus est dans la
 * bannière, ou par le bouton (utile au clavier et au tactile, où il n'y a
 * pas de survol).
 */
export function HeroSlides({ photos }: { photos: HeroPhoto[] }) {
  const [paused, setPaused] = useState(false);
  const labelId = useId();
  const count = Math.min(photos.length, 3);
  return (
    <>
      <div aria-hidden="true" className="absolute inset-0">
        {photos.slice(0, 3).map((photo, index) => (
          <img
            key={photo['400']}
            src={photo['800']}
            srcSet={`${photo['400']} 400w, ${photo['800']} 800w, ${photo['1600']} 1600w`}
            sizes="(min-width: 1024px) 1024px, 100vw"
            alt=""
            decoding="async"
            loading={index === 0 ? 'eager' : 'lazy'}
            fetchPriority={index === 0 ? 'high' : undefined}
            className={
              index > 0
                ? `absolute inset-0 size-full object-cover hero-slide-${count} [animation-play-state:var(--hero-play-state,running)]`
                : 'absolute inset-0 size-full object-cover'
            }
            style={
              index > 0
                ? ({
                    animationDelay: `${index * SLIDE_SECONDS - FADE_SECONDS}s`,
                    ...(paused ? { '--hero-play-state': 'paused' } : {}),
                  } as React.CSSProperties)
                : undefined
            }
          />
        ))}
        {/* Voile sombre : atmosphère, pas le contraste (voir le panneau du texte). */}
        <div className="absolute inset-0 bg-linear-to-b from-brand-navy/40 via-brand-navy/20 to-brand-navy/50" />
      </div>
      <button
        type="button"
        onClick={() => setPaused((value) => !value)}
        aria-describedby={labelId}
        className="absolute right-3 bottom-3 z-10 grid size-11 place-items-center rounded-full bg-brand-navy/70 text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
      >
        {paused ? (
          <svg viewBox="0 0 24 24" className="size-5" fill="currentColor" aria-hidden="true">
            <path d="M8 5v14l11-7z" />
          </svg>
        ) : (
          <svg viewBox="0 0 24 24" className="size-5" fill="currentColor" aria-hidden="true">
            <path d="M7 5h4v14H7zm6 0h4v14h-4z" />
          </svg>
        )}
        <span id={labelId} className="sr-only">
          {paused
            ? 'Relancer le défilement des photos'
            : 'Mettre les photos en pause'}
        </span>
      </button>
    </>
  );
}
