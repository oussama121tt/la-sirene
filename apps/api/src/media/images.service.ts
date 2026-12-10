// Entre le traitement des images et leur rangement.
import { Injectable, Logger } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { ProcessedImage, WIDTHS } from './image-processor.js';
import { StorageService } from './storage.service.js';

export type ImageFolder = 'categories' | 'products' | 'brands' | 'hero';

/** URL des trois formats, par largeur maximale en pixels. */
export type ImageUrls = Record<`${(typeof WIDTHS)[number]}`, string>;

const fileKey = (key: string, width: number) => `${key}-${width}.webp`;

@Injectable()
export class ImagesService {
  private readonly logger = new Logger(ImagesService.name);

  constructor(private readonly storage: StorageService) {}

  /** Écrit les trois formats sous un nouveau nom et renvoie la clé. */
  async store(folder: ImageFolder, image: ProcessedImage): Promise<string> {
    const key = `${folder}/${randomUUID()}`;
    try {
      for (const { width, content } of image.files) {
        await this.storage.save(fileKey(key, width), content);
      }
    } catch (error) {
      await this.discard([key]);
      throw error;
    }
    return key;
  }

  /** Nouveaux fichiers, au contenu identique ; renvoie la nouvelle clé. */
  async copy(folder: ImageFolder, source: string): Promise<string> {
    const key = `${folder}/${randomUUID()}`;
    try {
      for (const width of WIDTHS) {
        const content = await this.storage.read(fileKey(source, width));
        await this.storage.save(fileKey(key, width), content);
      }
    } catch (error) {
      await this.discard([key]);
      throw error;
    }
    return key;
  }

  /**
   * Efface des fichiers devenus inutiles. Appelé après l'écriture en base :
   * un échec est journalisé, il ne fait pas échouer la requête.
   */
  async discard(keys: (string | null)[]): Promise<void> {
    for (const key of keys) {
      if (!key) {
        continue;
      }
      for (const width of WIDTHS) {
        try {
          await this.storage.delete(fileKey(key, width));
        } catch (error) {
          this.logger.error(
            `Fichier non effacé : ${fileKey(key, width)}`,
            error instanceof Error ? error.stack : String(error),
          );
        }
      }
    }
  }

  urls(key: string): ImageUrls {
    return Object.fromEntries(
      WIDTHS.map((width) => [width, this.storage.url(fileKey(key, width))]),
    ) as ImageUrls;
  }

  publicUrls(key: string): ImageUrls {
    const base = (
      process.env.MEDIA_PUBLIC_URL ?? 'http://localhost:3001'
    ).replace(/\/$/, '');
    return Object.fromEntries(
      WIDTHS.map((width) => {
        const path = this.storage.url(fileKey(key, width));
        return [
          width,
          /^https?:\/\//.test(path)
            ? path
            : `${base}/${path.replace(/^\//, '')}`,
        ];
      }),
    ) as ImageUrls;
  }
}
