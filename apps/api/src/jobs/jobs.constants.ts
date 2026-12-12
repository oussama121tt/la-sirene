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
  email: 'email.envoi',
  notificationEmails: 'notifications.e-mails',
  restockAlertEmails: 'reapprovisionnement.e-mails',
  statsDay: 'statistiques.jour',
  statsNightly: 'statistiques.nuit',
  productAssociations: 'produits.souvent-achetes-ensemble',
  bestsellers: 'produits.meilleures-ventes',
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
  /**
   * Secondes entre deux lectures de la file quand elle est vide (5 par
   * défaut). Un e-mail attendu par une personne (code de confirmation) ne
   * peut pas patienter derrière ceux des autres à raison d'un toutes les 5 s.
   */
  pollingIntervalSeconds?: number;
  retryLimit: number;
  /** Secondes avant le premier réessai ; doublé à chaque essai. */
  retryDelay: number;
  /** Plafond du délai de réessai, en secondes. */
  retryDelayMax: number;
  /** Au-delà, la tâche est considérée comme perdue (secondes). */
  expireInSeconds: number;
  /** Durée de conservation des tâches terminées ou échouées (7 jours par défaut). */
  retentionSeconds?: number;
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
  {
    name: JOB.notificationEmails,
    // Chaque minute : une alerte part au plus une minute après sa création.
    cron: '* * * * *',
    retryLimit: 3,
    retryDelay: 30,
    retryDelayMax: HOUR,
    expireInSeconds: 120,
  },
  {
    name: JOB.restockAlertEmails,
    // Chaque minute : un client est prévenu au plus une minute après le
    // réapprovisionnement.
    cron: '* * * * *',
    retryLimit: 3,
    retryDelay: 30,
    retryDelayMax: HOUR,
    expireInSeconds: 120,
  },
  {
    name: JOB.statsDay,
    // Déposée par l'admin à chaque changement de statut ; singletonKey (voir
    // l'appelant) fusionne les dépôts rapprochés pour un même jour.
    retryLimit: 5,
    retryDelay: 30,
    retryDelayMax: HOUR,
    expireInSeconds: 300,
  },
  {
    name: JOB.statsNightly,
    // Rattrapage : recalcule hier et aujourd'hui (heure de Tunis), au cas où
    // un dépôt immédiat aurait été perdu. 00h10 UTC = 01h10 à Tunis (cron en
    // UTC, voir l'en-tête du fichier).
    cron: '10 0 * * *',
    retryLimit: 5,
    retryDelay: 60,
    retryDelayMax: HOUR,
    expireInSeconds: 600,
  },
  {
    name: JOB.bestsellers,
    // Meilleures ventes des 90 derniers jours : recalcul complet chaque nuit
    // (00h50 UTC), après les statistiques et les associations.
    cron: '50 0 * * *',
    retryLimit: 5,
    retryDelay: 60,
    retryDelayMax: HOUR,
    expireInSeconds: 600,
  },
  {
    name: JOB.productAssociations,
    // « Souvent achetés ensemble » (étape 4.10) : recalcul complet chaque
    // nuit, à partir des commandes livrées.
    cron: '30 0 * * *',
    retryLimit: 5,
    retryDelay: 60,
    retryDelayMax: HOUR,
    expireInSeconds: 1800,
  },
  {
    name: JOB.email,
    pollingIntervalSeconds: 1,
    // Déposée par l'API à chaque e-mail ; les réessais couvrent une panne SMTP.
    retryLimit: 6,
    retryDelay: 30,
    retryDelayMax: HOUR,
    expireInSeconds: 120,
    // La tâche porte l'adresse du destinataire : un jour suffit.
    retentionSeconds: 24 * HOUR,
  },
];

/** Les échecs et les tâches terminées sont gardés 7 jours. */
export const RETENTION_SECONDS = 7 * 24 * HOUR;
