'use client';

import { Button } from '@la-sirene/ui/button';
import { useEffect, useId, useRef, useState } from 'react';
import { ApiError } from '../lib/api';
import { errorMessage } from '../lib/error-message';
import { resizeImage } from '../lib/resize-image';

export type UploadFiles = (
  files: Blob[],
  onProgress: (percent: number) => void,
) => Promise<unknown>;

function message(cause: unknown): string {
  if (cause instanceof ApiError) {
    const text = cause.errors?.file;
    if (text) {
      return text;
    }
    if (cause.kind === 'invalid') {
      return cause.message;
    }
  }
  return errorMessage(cause);
}

export function ImageUploader({
  upload,
  label = 'Ajouter une photo',
  multiple = false,
  disabled = false,
}: {
  upload: UploadFiles;
  label?: string;
  multiple?: boolean;
  disabled?: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const errorId = useId();
  const pending = progress !== null;

  // Aperçus locaux, libérés quand la sélection change.
  useEffect(() => {
    if (typeof URL.createObjectURL !== 'function') {
      return;
    }
    const urls = files.map((file) => URL.createObjectURL(file));
    setPreviews(urls);
    return () => urls.forEach((url) => URL.revokeObjectURL(url));
  }, [files]);

  async function send(selected: File[]) {
    setFiles(selected);
    setError(null);
    setProgress(0);
    try {
      const resized = await Promise.all(selected.map(resizeImage));
      await upload(resized, setProgress);
      setFiles([]);
    } catch (cause) {
      setError(message(cause));
    } finally {
      setProgress(null);
    }
  }

  return (
    <div className="space-y-2">
      {/* Sans « capture » : le téléphone propose appareil photo ou galerie. */}
      <input
        ref={input}
        type="file"
        accept="image/*"
        multiple={multiple}
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(event) => {
          const selected = Array.from(event.target.files ?? []);
          // Permet de reprendre le même fichier ensuite.
          event.target.value = '';
          if (selected.length) {
            void send(selected);
          }
        }}
      />
      <Button
        variant="secondary"
        fullWidth
        loading={pending}
        disabled={disabled}
        aria-describedby={error ? errorId : undefined}
        onClick={() => input.current?.click()}
      >
        {label}
      </Button>

      {previews.length > 0 && (
        <ul className="flex flex-wrap justify-center gap-2">
          {previews.map((url, index) => (
            <li key={url}>
              <img
                src={url}
                alt={`Aperçu ${index + 1}`}
                width={80}
                height={80}
                className="size-20 rounded-ui border border-line object-cover"
              />
            </li>
          ))}
        </ul>
      )}
      {pending && (
        <progress
          max={100}
          value={progress}
          aria-label="Envoi en cours"
          className="h-2 w-full accent-brand-navy"
        />
      )}
      {error && (
        <div className="space-y-2">
          <p id={errorId} role="alert" className="text-brand-orange-dark">
            {error}
          </p>
          {files.length > 0 && (
            <Button variant="ghost" onClick={() => void send(files)}>
              Réessayer
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
