/**
 * Rangement des fichiers sur un stockage S3 (ou compatible : MinIO en dev).
 * Même contrat que LocalStorageService : les clés et leur forme ne changent
 * pas, seul l'endroit où le contenu est écrit change.
 */
import {
  CreateBucketCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  HeadBucketCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { MEDIA_PREFIX } from './local-storage.service.js';
import { StorageService } from './storage.service.js';

export interface S3StorageOptions {
  endpoint: string;
  region: string;
  bucket: string;
  accessKeyId: string;
  secretAccessKey: string;
  forcePathStyle: boolean;
}

export class S3StorageService extends StorageService {
  private readonly client: S3Client;
  private readonly bucket: string;

  constructor(options: S3StorageOptions) {
    super();
    this.bucket = options.bucket;
    this.client = new S3Client({
      endpoint: options.endpoint,
      region: options.region,
      forcePathStyle: options.forcePathStyle,
      credentials: {
        accessKeyId: options.accessKeyId,
        secretAccessKey: options.secretAccessKey,
      },
    });
  }

  /** Crée le compartiment s'il n'existe pas déjà (démarrage, dev avec MinIO). */
  async ensureBucket(): Promise<void> {
    try {
      await this.client.send(new HeadBucketCommand({ Bucket: this.bucket }));
    } catch {
      await this.client.send(new CreateBucketCommand({ Bucket: this.bucket }));
    }
  }

  async save(key: string, content: Buffer) {
    // « IfNoneMatch: * » : jamais d'écrasement, comme pour le disque local.
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: content,
        IfNoneMatch: '*',
      }),
    );
  }

  async read(key: string) {
    const result = await this.client.send(
      new GetObjectCommand({ Bucket: this.bucket, Key: key }),
    );
    const body = result.Body;
    if (!body) throw new Error('Objet introuvable.');
    const chunks: Buffer[] = [];
    for await (const chunk of body as AsyncIterable<Buffer>) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    }
    return Buffer.concat(chunks);
  }

  async delete(key: string) {
    // Un objet déjà absent n'est pas une erreur (même contrat que le disque).
    await this.client.send(
      new DeleteObjectCommand({ Bucket: this.bucket, Key: key }),
    );
  }

  async list() {
    const found: { key: string; modifiedAt: Date }[] = [];
    let continuationToken: string | undefined;
    do {
      const page = await this.client.send(
        new ListObjectsV2Command({
          Bucket: this.bucket,
          ContinuationToken: continuationToken,
        }),
      );
      for (const object of page.Contents ?? []) {
        if (object.Key) {
          found.push({
            key: object.Key,
            modifiedAt: object.LastModified ?? new Date(0),
          });
        }
      }
      continuationToken = page.NextContinuationToken;
    } while (continuationToken);
    return found;
  }

  url(key: string) {
    return `${MEDIA_PREFIX}${key}`;
  }
}
