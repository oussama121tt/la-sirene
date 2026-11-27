'use client';

import { Button } from '@la-sirene/ui/button';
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
    <fieldset className="space-y-2">
      <legend className="font-semibold">Photo</legend>
      {urls ? (
        <img
          src={mediaUrl(urls['400'])}
          alt="Photo actuelle de la catégorie"
          width={400}
          height={300}
          loading="lazy"
          className="aspect-[4/3] h-auto w-full max-w-xs rounded-ui border border-line object-cover"
        />
      ) : (
        <p className="text-sm text-stock-order">Aucune photo.</p>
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
          <div className="flex flex-wrap gap-2">
            <Button variant="destructiveSolid" onClick={() => void remove()}>
              Confirmer la suppression
            </Button>
            <Button variant="secondary" onClick={() => setConfirming(false)}>
              Garder la photo
            </Button>
          </div>
        ) : (
          <Button variant="destructive" onClick={() => setConfirming(true)}>
            Supprimer la photo
          </Button>
        ))}
    </fieldset>
  );
}
