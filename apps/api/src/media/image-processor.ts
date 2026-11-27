// Contrôle et réencodage des images reçues.
import sharp from 'sharp';

export const MAX_FILE_BYTES = 10 * 1024 * 1024;
/** Au-delà, l'image est refusée avant d'être décodée (« bombe » de pixels). */
export const MAX_PIXELS = 50_000_000;
export const WIDTHS = [400, 800, 1600] as const;
const QUALITY = 80;

export const FORMAT_ERROR = 'Format non accepté : JPEG, PNG ou WebP';
export const SIZE_ERROR = 'Image trop lourde : 10 Mo au maximum';
export const PIXELS_ERROR =
  'Image trop grande : 50 millions de pixels au maximum';

export class ImageError extends Error {}

/** Le type se lit dans le contenu, jamais dans l'extension ni l'en-tête. */
export function detectFormat(file: Buffer): 'jpeg' | 'png' | 'webp' | null {
  if (file.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) {
    return 'jpeg';
  }
  if (
    file
      .subarray(0, 8)
      .equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
  ) {
    return 'png';
  }
  if (
    file.toString('latin1', 0, 4) === 'RIFF' &&
    file.toString('latin1', 8, 12) === 'WEBP'
  ) {
    return 'webp';
  }
  return null;
}

export interface ProcessedImage {
  files: { width: (typeof WIDTHS)[number]; content: Buffer }[];
  /** Dimensions du plus grand format. */
  width: number;
  height: number;
}

/**
 * Réencode en WebP : métadonnées (EXIF, GPS) supprimées et contenu caché
 * neutralisé. L'orientation du téléphone est appliquée avant.
 */
export async function processImage(file: Buffer): Promise<ProcessedImage> {
  const format = detectFormat(file);
  if (!format) {
    throw new ImageError(FORMAT_ERROR);
  }
  const open = () => sharp(file, { limitInputPixels: MAX_PIXELS });
  try {
    const metadata = await sharp(file, { limitInputPixels: false }).metadata();
    if (metadata.format !== format) {
      throw new ImageError(FORMAT_ERROR);
    }
    if ((metadata.width ?? 0) * (metadata.height ?? 0) > MAX_PIXELS) {
      throw new ImageError(PIXELS_ERROR);
    }
    const files: ProcessedImage['files'] = [];
    let size = { width: 0, height: 0 };
    // L'un après l'autre, pour limiter la mémoire.
    for (const width of WIDTHS) {
      const { data, info } = await open()
        .rotate()
        .resize({ width, withoutEnlargement: true })
        .webp({ quality: QUALITY })
        .toBuffer({ resolveWithObject: true });
      files.push({ width, content: data });
      size = { width: info.width, height: info.height };
    }
    return { files, ...size };
  } catch (error) {
    // Fichier abîmé ou piégé : même refus, sans détail technique.
    throw error instanceof ImageError ? error : new ImageError(FORMAT_ERROR);
  }
}
