// Réduit une photo avant l'envoi, pour économiser les données mobiles.
// L'API refait tous les contrôles : ceci n'est qu'un confort.
export const MAX_SIDE = 2000;

export function fitWithin(width: number, height: number, max = MAX_SIDE) {
  const scale = Math.min(1, max / Math.max(width, height));
  return {
    width: Math.round(width * scale),
    height: Math.round(height * scale),
  };
}

/** Renvoie le fichier d'origine s'il est assez petit ou illisible. */
export async function resizeImage(file: Blob): Promise<Blob> {
  if (typeof createImageBitmap !== 'function') {
    return file;
  }
  try {
    // Orientation du téléphone appliquée avant le dessin.
    const bitmap = await createImageBitmap(file, {
      imageOrientation: 'from-image',
    });
    try {
      if (Math.max(bitmap.width, bitmap.height) <= MAX_SIDE) {
        return file;
      }
      const canvas = document.createElement('canvas');
      Object.assign(canvas, fitWithin(bitmap.width, bitmap.height));
      const context = canvas.getContext('2d');
      if (!context) {
        return file;
      }
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      // WebP garde la transparence des PNG.
      const type = file.type === 'image/jpeg' ? 'image/jpeg' : 'image/webp';
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, type, 0.85),
      );
      return blob ?? file;
    } finally {
      bitmap.close();
    }
  } catch {
    return file;
  }
}
