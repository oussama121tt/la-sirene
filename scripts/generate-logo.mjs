// pnpm logo : décline assets/logo-la-sirene.png pour les deux sites.
// Le fichier source n'est jamais modifié.
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = fileURLToPath(new URL('..', import.meta.url));
const source = `${root}assets/logo-la-sirene.png`;

const png = (size) =>
  sharp(source).resize(size, size).png({
    compressionLevel: 9,
    palette: true,
    quality: 90,
  });

for (const app of ['boutique', 'admin']) {
  const logo = `${root}apps/${app}/public/logo`;
  const icons = `${root}apps/${app}/public/icons`;
  await mkdir(logo, { recursive: true });
  await mkdir(icons, { recursive: true });

  for (const size of [40, 64, 128, 256]) {
    await sharp(source)
      .resize(size, size)
      .webp({ quality: 85 })
      .toFile(`${logo}/logo-${size}.webp`);
    await png(size).toFile(`${logo}/logo-${size}.png`);
  }
  for (const size of [32, 48]) {
    await png(size).toFile(`${icons}/favicon-${size}.png`);
  }
  // iOS remplace la transparence par du noir : fond blanc.
  await sharp(source)
    .resize(180, 180)
    .flatten({ background: '#ffffff' })
    .png({ compressionLevel: 9 })
    .toFile(`${icons}/apple-touch-icon.png`);
  for (const size of [192, 512]) {
    await png(size).toFile(`${icons}/icon-${size}.png`);
  }
}
console.log('Logo décliné dans apps/*/public.');
