'use client';

import { useEffect, useState } from 'react';
import { errorMessage } from '../lib/error-message';
import { heroImagesApi, type HeroSlot } from '../lib/images';
import { Alert } from './alert';
import { ImageField } from './image-field';

/**
 * Les trois photos de la bannière de l'accueil, qui s'enchaînent en fondu.
 * Indépendantes du formulaire des réglages : chaque envoi est enregistré tout
 * de suite.
 */
export function HeroPhotos() {
  const [slots, setSlots] = useState<HeroSlot[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    heroImagesApi.list().then(setSlots, (cause) => setError(errorMessage(cause)));
  }, []);

  return (
    <section
      aria-labelledby="banniere-photos"
      className="space-y-4 rounded-ui border border-line bg-white p-4"
    >
      <div className="space-y-1">
        <h2
          id="banniere-photos"
          className="text-heading font-semibold text-brand-navy"
        >
          Photos de la bannière
        </h2>
        <p className="text-sm text-stock-order">
          Jusqu’à trois photos, affichées en fondu sur l’accueil de la boutique.
          Sans photo, la bannière garde son dégradé bleu.
        </p>
      </div>
      {error && <Alert>{error}</Alert>}
      {!slots && !error && <p role="status">Chargement…</p>}
      {slots && (
        <div className="space-y-6">
          {slots.map(({ slot, imageUrl }) => (
            <ImageField
              key={slot}
              wide
              legend={`Photo ${slot}`}
              alt={`Photo ${slot} actuelle de la bannière`}
              noun={{ the: 'la photo', a: 'une photo', keep: 'Garder la photo' }}
              emptyText="Aucune photo."
              initial={imageUrl}
              upload={async (file, onProgress) =>
                (await heroImagesApi.set(slot, file, onProgress)).imageUrl
              }
              remove={() => heroImagesApi.remove(slot)}
              onChange={() => undefined}
            />
          ))}
          <p className="text-center text-sm text-stock-order">
            Conseil : une photo large (environ 3 fois plus large que haute), de
            1 600 pixels de large au moins, le sujet près du centre : sur
            téléphone, les côtés sont coupés.
          </p>
        </div>
      )}
    </section>
  );
}
