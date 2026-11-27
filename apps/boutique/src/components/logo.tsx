import Image from 'next/image';

export const LOGO_ALT = 'La Sirène, vente de matériel de pêche';

// Fichiers déjà optimisés par « pnpm logo » : WebP, PNG en secours.
export function Logo() {
  return (
    <picture>
      <source
        type="image/webp"
        srcSet="/logo/logo-40.webp 1x, /logo/logo-128.webp 2x"
      />
      <Image
        src="/logo/logo-40.png"
        alt={LOGO_ALT}
        width={40}
        height={40}
        loading="eager"
        unoptimized
      />
    </picture>
  );
}
