// Images de démonstration dessinées par le code : aucun droit d'auteur.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import sharp from 'sharp';
import {
  processImage,
  WIDTHS,
  type ProcessedImage,
} from '../src/media/image-processor.js';

export function demoImage(from: string, to: string): Promise<Buffer> {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1200">
    <defs><linearGradient id="g" x2="1">
      <stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/>
    </linearGradient></defs>
    <rect width="1600" height="1200" fill="url(#g)"/>
    <circle cx="1150" cy="420" r="260" fill="#ffffff" fill-opacity="0.25"/>
    <path d="M150 950 L1450 250" stroke="#ffffff" stroke-width="36" stroke-linecap="round"/>
  </svg>`;
  return sharp(Buffer.from(svg)).jpeg({ quality: 85 }).toBuffer();
}

/** Même dégradé = même contenu : calculé une fois, puis relu depuis le disque. */
const CACHE_DIR = resolve(
  import.meta.dirname,
  '../node_modules/.cache/demo-photos',
);
const memory = new Map<string, Promise<ProcessedImage>>();

const fromDisk = async (name: string): Promise<ProcessedImage> => {
  const meta = JSON.parse(
    await readFile(resolve(CACHE_DIR, `${name}.json`), 'utf8'),
  ) as { width: number; height: number };
  const files = await Promise.all(
    WIDTHS.map(async (width) => ({
      width,
      content: await readFile(resolve(CACHE_DIR, `${name}-${width}.webp`)),
    })),
  );
  return { files, ...meta };
};

async function build(from: string, to: string, name: string) {
  try {
    return await fromDisk(name);
  } catch {
    const photo = await processImage(await demoImage(from, to));
    try {
      await mkdir(CACHE_DIR, { recursive: true });
      for (const { width, content } of photo.files) {
        await writeFile(resolve(CACHE_DIR, `${name}-${width}.webp`), content);
      }
      // Écrit en dernier : un cache à moitié écrit n'est jamais relu.
      await writeFile(
        resolve(CACHE_DIR, `${name}.json`),
        JSON.stringify({ width: photo.width, height: photo.height }),
      );
    } catch {
      // Le cache est un confort : sans lui, on recalcule.
    }
    return photo;
  }
}

export function demoPhoto(from: string, to: string): Promise<ProcessedImage> {
  const name = `${from}${to}`.replaceAll(/[^0-9a-f]/gi, '');
  let photo = memory.get(name);
  if (!photo) {
    photo = build(from, to, name);
    memory.set(name, photo);
  }
  return photo;
}
