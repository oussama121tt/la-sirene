'use client';

import { CategoryCircle } from '@la-sirene/ui/category-circle';
import { categoryImageApi, type ImageUrls } from '../lib/images';
import { ImageField } from './image-field';

/** Photo d'une catégorie, avec son cadrage rond tel qu'en boutique. */
export function CategoryPhoto({
  categoryId,
  initial,
  onChange,
}: {
  categoryId: string;
  initial: ImageUrls | null;
  onChange: () => void;
}) {
  return (
    <ImageField
      legend="Photo"
      alt="Photo actuelle de la catégorie"
      noun={{ the: 'la photo', a: 'une photo', keep: 'Garder la photo' }}
      emptyText="Aucune photo."
      initial={initial}
      upload={async (file, onProgress) =>
        (await categoryImageApi.set(categoryId, file, onProgress)).imageUrl
      }
      remove={() => categoryImageApi.remove(categoryId)}
      onChange={onChange}
      preview={(src) => (
        <figure className="flex flex-col items-center gap-1">
          <CategoryCircle src={src} />
          <figcaption className="text-sm text-stock-order">
            Aperçu dans la boutique
          </figcaption>
        </figure>
      )}
      advice="Conseil : une photo carrée, le sujet au centre."
    />
  );
}
