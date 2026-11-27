// Lecture d'un envoi multipart. Les guards (session, CSRF, rôle) sont passés
// avant : rien n'est lu pour un inconnu.
import { BadRequestException, PayloadTooLargeException } from '@nestjs/common';
import {
  ImageError,
  processImage,
  ProcessedImage,
  SIZE_ERROR,
} from './image-processor.js';

export const MAX_FILES = 10;

export interface UploadRequest {
  isMultipart(): boolean;
  files(): AsyncIterableIterator<{ toBuffer(): Promise<Buffer> }>;
  raw: { resume(): unknown };
}

const fieldError = (message: string) => ({
  message,
  errors: { file: message },
});

const TOO_MANY = `${MAX_FILES} photos au maximum`;

/**
 * Lit et traite les images envoyées. Tout ou rien : un seul fichier refusé et
 * rien n'est enregistré.
 */
export async function readImages(
  request: UploadRequest,
  max: number,
): Promise<ProcessedImage[]> {
  if (!request.isMultipart()) {
    throw new BadRequestException(fieldError('Envoyez une image.'));
  }
  const images: ProcessedImage[] = [];
  try {
    for await (const part of request.files()) {
      if (images.length >= max) {
        throw new BadRequestException(
          fieldError(max === 1 ? 'Une seule photo à la fois' : TOO_MANY),
        );
      }
      images.push(await processImage(await part.toBuffer()));
    }
  } catch (error) {
    // Vide le reste de l'envoi, pour que le client puisse lire la réponse.
    request.raw.resume();
    const code = (error as { code?: string }).code;
    if (code === 'FST_REQ_FILE_TOO_LARGE') {
      throw new PayloadTooLargeException(fieldError(SIZE_ERROR));
    }
    if (code === 'FST_FILES_LIMIT') {
      throw new BadRequestException(fieldError(TOO_MANY));
    }
    if (error instanceof ImageError) {
      throw new BadRequestException(fieldError(error.message));
    }
    throw error;
  }
  if (images.length === 0) {
    throw new BadRequestException(fieldError('Envoyez une image.'));
  }
  return images;
}
