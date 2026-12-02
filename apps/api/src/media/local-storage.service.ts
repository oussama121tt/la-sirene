import {
  mkdir,
  readdir,
  readFile,
  rm,
  stat,
  writeFile,
} from 'node:fs/promises';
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

  async list() {
    const found: { key: string; modifiedAt: Date }[] = [];
    const walk = async (directory: string) => {
      let entries;
      try {
        entries = await readdir(directory, { withFileTypes: true });
      } catch {
        return; // Dossier absent : rien n'est rangé.
      }
      for (const entry of entries) {
        const path = resolve(directory, entry.name);
        if (entry.isDirectory()) {
          await walk(path);
        } else if (entry.isFile()) {
          found.push({
            key: path
              .slice(this.root.length + 1)
              .split(sep)
              .join('/'),
            modifiedAt: (await stat(path)).mtime,
          });
        }
      }
    };
    await walk(this.root);
    return found;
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
