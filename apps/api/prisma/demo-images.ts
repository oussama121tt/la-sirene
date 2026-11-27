// Images de démonstration dessinées par le code : aucun droit d'auteur.
import sharp from 'sharp';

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
