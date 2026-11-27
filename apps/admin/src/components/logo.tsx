import Image from 'next/image';

export const LOGO_ALT = 'La Sirène, vente de matériel de pêche';

// Fichiers déjà optimisés par « pnpm logo » : WebP, PNG en secours.
const SOURCES = {
  40: { webp: '/logo/logo-40.webp 1x, /logo/logo-128.webp 2x' },
  128: { webp: '/logo/logo-128.webp 1x, /logo/logo-256.webp 2x' },
} as const;

export function Logo({ size }: { size: keyof typeof SOURCES }) {
  return (
    <picture>
      <source type="image/webp" srcSet={SOURCES[size].webp} />
      <Image
        src={`/logo/logo-${size}.png`}
        alt={LOGO_ALT}
        width={size}
        height={size}
        loading="eager"
        unoptimized
      />
    </picture>
  );
}
