// Dates affichées en heure de Tunis, comme sur la boutique.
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

/** « 2 décembre 2026 » ou « 2 décembre 2026 à 10:00 ». */
export function formatOrderDate(iso: string, withTime = false): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  const day = DATE_FORMAT.format(date);
  return withTime ? `${day} à ${TIME_FORMAT.format(date)}` : day;
}
