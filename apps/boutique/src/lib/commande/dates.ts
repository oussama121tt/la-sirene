// Dates affichées en heure de Tunis, quelle que soit la machine du visiteur.
const TIME_ZONE = 'Africa/Tunis';

const DATE_FORMAT = new Intl.DateTimeFormat('fr-FR', {
  timeZone: TIME_ZONE,
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});

const TIME_FORMAT = new Intl.DateTimeFormat('fr-FR', {
  timeZone: TIME_ZONE,
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

/** « 2026-12-02T09:00:00Z » → « 2 décembre 2026 » (ou « … à 10:00 »). */
export function formatDateFr(iso: string, withTime = false): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  const day = DATE_FORMAT.format(date);
  return withTime ? `${day} à ${TIME_FORMAT.format(date)}` : day;
}
