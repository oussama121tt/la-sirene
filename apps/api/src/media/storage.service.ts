/**
 * Rangement des fichiers. Une seule implémentation pour l'instant (disque
 * local) ; un stockage externe la remplacera sans toucher au reste.
 * Les clés sont fabriquées par l'API, jamais à partir d'un nom reçu.
 */
export abstract class StorageService {
  abstract save(key: string, content: Buffer): Promise<void>;
  abstract read(key: string): Promise<Buffer>;
  /** Un fichier déjà absent n'est pas une erreur. */
  abstract delete(key: string): Promise<void>;
  /** Tous les fichiers rangés, avec leur date de dernière écriture. */
  abstract list(): Promise<{ key: string; modifiedAt: Date }[]>;
  /** Adresse publique : chemin relatif à l'API, ou URL complète. */
  abstract url(key: string): string;
}
