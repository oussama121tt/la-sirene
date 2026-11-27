import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, resolve, sep } from 'node:path';
import { StorageService } from './storage.service.js';

export const MEDIA_PREFIX = '/media/';

export class LocalStorageService extends StorageService {
  private readonly root: string;

  constructor(directory: string) {
    super();
    this.root = resolve(directory);
  }

  async save(key: string, content: Buffer) {
    const path = this.path(key);
    await mkdir(dirname(path), { recursive: true });
    // « wx » : jamais d'écrasement, le cache des images est permanent.
    await writeFile(path, content, { flag: 'wx' });
  }

  read(key: string) {
    return readFile(this.path(key));
  }

  async delete(key: string) {
    await rm(this.path(key), { force: true });
  }

  url(key: string) {
    return `${MEDIA_PREFIX}${key}`;
  }

  // Défense en profondeur : aucune clé ne sort du dossier.
  private path(key: string): string {
    const path = resolve(this.root, key);
    if (!path.startsWith(this.root + sep)) {
      throw new Error('Clé de stockage invalide.');
    }
    return path;
  }
}
