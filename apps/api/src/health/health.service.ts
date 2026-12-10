import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Redis } from 'ioredis';
import { Env } from '../config/env.validation.js';
import { S3StorageService } from '../media/s3-storage.service.js';
import { StorageService } from '../media/storage.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

const TIMEOUT_MS = 2000;

export type DependencyState = 'ok' | 'error';

export interface Health {
  status: DependencyState;
  db: DependencyState;
  search: DependencyState;
}

export interface Readiness extends Health {
  storage: DependencyState;
  cache: DependencyState | 'absent';
}

@Injectable()
export class HealthService {
  private readonly logger = new Logger(HealthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly config: ConfigService<Env, true>,
  ) {}

  /** Le processus répond : rien d'autre n'est vérifié (sonde de vivacité). */
  live(): Health {
    return { status: 'ok', db: 'ok', search: 'ok' };
  }

  async check(): Promise<Health> {
    const [db, search] = await Promise.all([
      this.probe('base de données', () => this.checkDatabase()),
      this.probe('Meilisearch', () => this.checkSearch()),
    ]);
    const status = db === 'ok' && search === 'ok' ? 'ok' : 'error';
    return { status, db, search };
  }

  /** Sonde de disponibilité : aussi le stockage et, s'il est configuré, Valkey. */
  async ready(): Promise<Readiness> {
    const [{ db, search }, storage, cache] = await Promise.all([
      this.check(),
      this.probe('stockage', () => this.checkStorage()),
      this.checkCache(),
    ]);
    const status =
      db === 'ok' && search === 'ok' && storage === 'ok' && cache !== 'error'
        ? 'ok'
        : 'error';
    return { status, db, search, storage, cache };
  }

  private async checkDatabase() {
    await this.prisma.$queryRaw`SELECT 1`;
  }

  // Requête qui exige la clé : /health répondrait même avec une clé fausse.
  private async checkSearch() {
    const url = new URL(
      '/indexes?limit=1',
      this.config.get('MEILI_HOST', { infer: true }),
    );
    const key = this.config.get('MEILI_API_KEY', { infer: true });
    const response = await fetch(url, {
      headers: { authorization: `Bearer ${key}` },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) {
      throw new Error(`Meilisearch a répondu ${response.status}`);
    }
  }

  private async checkStorage() {
    if (this.storage instanceof S3StorageService) {
      await this.storage.ensureBucket();
    } else {
      await this.storage.list();
    }
  }

  private async checkCache(): Promise<DependencyState | 'absent'> {
    const url = this.config.get('VALKEY_URL', { infer: true });
    if (!url) return 'absent';
    return this.probe('Valkey', async () => {
      const client = new Redis(url, {
        lazyConnect: true,
        maxRetriesPerRequest: 1,
      });
      try {
        await client.connect();
        await client.ping();
      } finally {
        client.disconnect();
      }
    });
  }

  // Le détail d'une panne reste dans les logs, le client ne voit que « error ».
  private async probe(
    name: string,
    run: () => Promise<void>,
  ): Promise<DependencyState> {
    let timer: NodeJS.Timeout | undefined;
    try {
      await Promise.race([
        run(),
        new Promise<never>((_, reject) => {
          timer = setTimeout(
            () => reject(new Error('délai dépassé')),
            TIMEOUT_MS,
          );
        }),
      ]);
      return 'ok';
    } catch (error) {
      this.logger.error(
        `Santé : ${name} en panne`,
        error instanceof Error ? error.stack : String(error),
      );
      return 'error';
    } finally {
      clearTimeout(timer);
    }
  }
}
