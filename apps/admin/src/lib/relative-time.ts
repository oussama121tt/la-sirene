const rtf = new Intl.RelativeTimeFormat('fr', { numeric: 'always' });

/** « à l'instant », « il y a 5 min », « il y a 2 h », « il y a 3 j », puis la date. */
export function relativeTime(iso: string, now: Date = new Date()): string {
  const seconds = Math.round((now.getTime() - new Date(iso).getTime()) / 1000);
  if (seconds < 45) {
    return 'à l’instant';
  }
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) {
    return rtf
      .format(-minutes, 'minute')
      .replace('minutes', 'min')
      .replace('minute', 'min');
  }
  const hours = Math.round(minutes / 60);
  if (hours < 24) {
    return rtf
      .format(-hours, 'hour')
      .replace('heures', 'h')
      .replace('heure', 'h');
  }
  const days = Math.round(hours / 24);
  if (days < 30) {
    return rtf.format(-days, 'day').replace('jours', 'j').replace('jour', 'j');
  }
  return new Date(iso).toLocaleDateString('fr-FR', {
    timeZone: 'Africa/Tunis',
    dateStyle: 'short',
  });
}
