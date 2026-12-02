// Les tâches de fond : leur nom, leur rythme et leur politique de réessai.
// Chaque tâche est reprise avec un délai croissant ; après les essais, elle
// reste consultable dans la file des échecs (« failed »).

export const JOB = {
  searchOutbox: 'recherche.boite-d-envoi',
  stockAlerts: 'stock.alertes',
  purgeSessions: 'purge.sessions-admin',
  purgeKeys: 'purge.cles-d-idempotence',
  purgeImages: 'purge.images-orphelines',
  purgePreviews: 'purge.apercus-d-import',
} as const;

export type JobName = (typeof JOB)[keyof typeof JOB];

/** File où atterrissent les tâches qui ont épuisé leurs essais. */
export const DEAD_LETTER = 'echecs';

export interface JobDefinition {
  name: JobName;
  /** Planification cron (UTC) ; absente : déclenchée par le processus. */
  cron?: string;
  /** Intervalle en secondes, pour ce que cron ne sait pas faire (< 1 minute). */
  everySeconds?: number;
  retryLimit: number;
  /** Secondes avant le premier réessai ; doublé à chaque essai. */
  retryDelay: number;
  /** Plafond du délai de réessai, en secondes. */
  retryDelayMax: number;
  /** Au-delà, la tâche est considérée comme perdue (secondes). */
  expireInSeconds: number;
}

const HOUR = 3600;

export const JOBS: JobDefinition[] = [
  {
    name: JOB.searchOutbox,
    everySeconds: 5,
    // La tâche suivante, 5 secondes plus tard, est déjà le réessai.
    retryLimit: 0,
    retryDelay: 5,
    retryDelayMax: 60,
    expireInSeconds: 120,
  },
  {
    name: JOB.stockAlerts,
    cron: '0 * * * *',
    retryLimit: 5,
    retryDelay: 30,
    retryDelayMax: HOUR,
    expireInSeconds: 600,
  },
  {
    name: JOB.purgeSessions,
    cron: '15 3 * * *',
    retryLimit: 5,
    retryDelay: 60,
    retryDelayMax: HOUR,
    expireInSeconds: 600,
  },
  {
    name: JOB.purgeKeys,
    cron: '30 3 * * *',
    retryLimit: 5,
    retryDelay: 60,
    retryDelayMax: HOUR,
    expireInSeconds: 600,
  },
  {
    name: JOB.purgeImages,
    cron: '45 3 * * *',
    retryLimit: 5,
    retryDelay: 60,
    retryDelayMax: HOUR,
    expireInSeconds: 1800,
  },
  {
    name: JOB.purgePreviews,
    cron: '0 4 * * *',
    retryLimit: 5,
    retryDelay: 60,
    retryDelayMax: HOUR,
    expireInSeconds: 600,
  },
];

/** Les échecs et les tâches terminées sont gardés 7 jours. */
export const RETENTION_SECONDS = 7 * 24 * HOUR;
