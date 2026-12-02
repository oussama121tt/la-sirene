import { serializeJsonLd } from '../lib/json-ld';

/** Données structurées d'une page (rendues côté serveur, sans JavaScript client). */
export function JsonLd({ data }: { data: unknown }) {
  return (
    <script
      type="application/ld+json"
      // Le contenu est du JSON dont « < » est échappé : voir serializeJsonLd.
      dangerouslySetInnerHTML={{ __html: serializeJsonLd(data) }}
    />
  );
}
