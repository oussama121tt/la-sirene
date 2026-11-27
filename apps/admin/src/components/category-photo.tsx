'use client';

import { Button } from '@la-sirene/ui/button';
import { CategoryCircle } from '@la-sirene/ui/category-circle';
import { useState } from 'react';
import { errorMessage } from '../lib/error-message';
import { categoryImageApi, mediaUrl, type ImageUrls } from '../lib/images';
import { Alert } from './alert';
import { ImageUploader } from './image-uploader';

/** Photo d'une catégorie : ajouter, remplacer, supprimer. */
export function CategoryPhoto({
  categoryId,
  initial,
  onChange,
}: {
  categoryId: string;
  initial: ImageUrls | null;
  onChange: () => void;
}) {
  const [urls, setUrls] = useState(initial);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function remove() {
    setError(null);
    try {
      await categoryImageApi.remove(categoryId);
      setUrls(null);
      setConfirming(false);
      onChange();
    } catch (cause) {
      setError(errorMessage(cause));
    }
  }

  return (
    <fieldset>
      <legend className="mx-auto font-semibold">Photo</legend>
      {/* Aperçu et boutons : même colonne centrée, même largeur. */}
      <div className="mx-auto mt-2 w-full max-w-60 space-y-3">
        {urls ? (
          <>
            <img
              src={mediaUrl(urls['400'])}
              alt="Photo actuelle de la catégorie"
              width={240}
              height={240}
              loading="lazy"
              className="aspect-square h-auto w-full rounded-ui border border-line object-cover"
            />
            <figure className="flex flex-col items-center gap-1">
              <CategoryCircle src={mediaUrl(urls['400'])} />
              <figcaption className="text-sm text-stock-order">
                Aperçu dans la boutique
              </figcaption>
            </figure>
          </>
        ) : (
          <p className="flex aspect-square w-full items-center justify-center rounded-ui border border-dashed border-line text-sm text-stock-order">
            Aucune photo.
          </p>
        )}
        <ImageUploader
          label={urls ? 'Remplacer la photo' : 'Ajouter une photo'}
          upload={async ([file], onProgress) => {
            const result = await categoryImageApi.set(
              categoryId,
              file,
              onProgress,
            );
            setUrls(result.imageUrl);
            setConfirming(false);
            onChange();
          }}
        />
        {error && <Alert>{error}</Alert>}
        {urls &&
          (confirming ? (
            <div className="space-y-2">
              <Button
                variant="destructiveSolid"
                fullWidth
                onClick={() => void remove()}
              >
                Confirmer la suppression
              </Button>
              <Button
                variant="secondary"
                fullWidth
                onClick={() => setConfirming(false)}
              >
                Garder la photo
              </Button>
            </div>
          ) : (
            <Button
              variant="destructive"
              fullWidth
              onClick={() => setConfirming(true)}
            >
              Supprimer la photo
            </Button>
          ))}
      </div>
      <p className="mt-2 text-center text-sm text-stock-order">
        Conseil : une photo carrée, le sujet au centre.
      </p>
    </fieldset>
  );
}
