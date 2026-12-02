// L'index Meilisearch : réglages, boîte d'envoi et reconstruction. La boîte
// d'envoi (table SearchOutbox) est remplie par des déclencheurs de la base,
// dans la même transaction que l'écriture.
import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
  Optional,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Meilisearch, type Index } from 'meilisearch';
import { CacheInvalidationService } from '../cache-invalidation/cache-invalidation.service.js';
import type { Env } from '../config/env.validation.js';
import { ImagesService } from '../media/images.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { buildDocuments, type SearchDocument } from './search.documents.js';
import { indexSettings } from './search.settings.js';

const EVERY_MS = 5_000;
const BATCH = 200;
/** Pour qu'une panne ne laisse pas les visiteurs attendre. */
const REQUEST_TIMEOUT_MS = 5_000;
const TASK_TIMEOUT_MS = 60_000;

@Injectable()
export class SearchIndexService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(SearchIndexService.name);
  private readonly client: Meilisearch;
  private readonly uid: string;
  private timer: ReturnType<typeof setInterval> | undefined;
  /** Caractéristiques déjà déclarées à l'index ; null : à (re)faire. */
  private applied: string[] | null = null;
  private flushing: Promise<boolean> | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly images: ImagesService,
    config: ConfigService<Env, true>,
    // Absent dans les scripts : la boutique n'est alors pas prévenue.
    @Optional() private readonly cache?: CacheInvalidationService,
  ) {
    this.client = new Meilisearch({
      host: config.get('MEILI_HOST', { infer: true }),
      apiKey: config.get('MEILI_API_KEY', { infer: true }),
      timeout: REQUEST_TIMEOUT_MS,
    });
    this.uid = config.get('MEILI_INDEX', { infer: true }) ?? 'products';
  }

  onModuleInit() {
    // Les tests appellent flush() eux-mêmes ; la reconstruction aussi. Le
    // serveur des tests de bout en bout (SEARCH_AUTORUN=1) tourne comme en vrai.
    if (
      (process.env.NODE_ENV === 'test' && process.env.SEARCH_AUTORUN !== '1') ||
      process.env.SEARCH_REINDEX_MODE === '1'
    ) {
      return;
    }
    this.timer = setInterval(() => void this.flush(), EVERY_MS);
    this.timer.unref();
    void this.flush();
  }

  onModuleDestroy() {
    clearInterval(this.timer);
  }

  index(): Index<SearchDocument> {
    return this.client.index<SearchDocument>(this.uid);
  }

  /** Après une erreur : tout revérifier au prochain essai. */
  forget() {
    this.applied = null;
  }

  /**
   * Crée l'index s'il manque et applique les réglages quand ils changent.
   * Renvoie les caractéristiques filtrables déclarées à l'index.
   */
  async ensureSettings(): Promise<string[]> {
    const keys = await this.filterableKeys();
    if (this.applied && this.applied.join() === keys.join()) {
      return keys;
    }
    await this.create(this.uid);
    await this.wait(this.index().updateSettings(indexSettings(keys)));
    this.applied = keys;
    return keys;
  }

  /**
   * Traite la boîte d'envoi. Ne lève jamais : en cas de panne, les lignes
   * restent et seront reprises. Un seul traitement à la fois.
   */
  flush(): Promise<boolean> {
    this.flushing ??= this.drain().finally(() => {
      this.flushing = null;
    });
    return this.flushing;
  }

  private async drain(): Promise<boolean> {
    try {
      await this.ensureSettings();
      let changed = false;
      for (;;) {
        const rows = await this.prisma.searchOutbox.findMany({
          orderBy: { createdAt: 'asc' },
          take: BATCH,
        });
        if (!rows.length) {
          // La boutique garde les listes en cache : elle n'est prévenue qu'une
          // fois l'index à jour, sinon elle remettrait en cache l'ancien état.
          if (changed) this.cache?.invalidate();
          return true;
        }
        const ids = rows.map((row) => row.productId);
        const documents = await buildDocuments(this.prisma, this.images, ids);
        // Remplacement complet : une caractéristique retirée disparaît.
        const visible = new Set(documents.map((document) => document.id));
        const hidden = ids.filter((id) => !visible.has(id));
        if (documents.length) {
          await this.wait(
            this.index().addDocuments(documents, { primaryKey: 'id' }),
          );
        }
        if (hidden.length) {
          await this.wait(this.index().deleteDocuments(hidden));
        }
        // La version évite d'effacer une modification arrivée entre-temps.
        await this.prisma.searchOutbox.deleteMany({
          where: {
            OR: rows.map(({ productId, version }) => ({ productId, version })),
          },
        });
        changed = true;
        if (rows.length < BATCH) {
          this.cache?.invalidate();
          return true;
        }
      }
    } catch (error) {
      this.forget();
      this.logger.error(
        'La boîte d’envoi de la recherche sera réessayée.',
        error instanceof Error ? error.stack : String(error),
      );
      return false;
    }
  }

  /**
   * Reconstruit l'index à côté, puis l'échange avec l'ancien : la recherche
   * ne s'interrompt pas.
   */
  async reindex(): Promise<void> {
    await this.create(this.uid);
    const temporary = `${this.uid}_tmp_${Date.now()}`;
    const keys = await this.filterableKeys();
    const ids = (
      await this.prisma.product.findMany({ select: { id: true } })
    ).map((row) => row.id);
    try {
      await this.create(temporary);
      const target = this.client.index<SearchDocument>(temporary);
      await this.wait(target.updateSettings(indexSettings(keys)));
      for (let start = 0; start < ids.length; start += BATCH) {
        const documents = await buildDocuments(
          this.prisma,
          this.images,
          ids.slice(start, start + BATCH),
        );
        if (documents.length) {
          await this.wait(target.addDocuments(documents, { primaryKey: 'id' }));
        }
      }
      await this.wait(
        this.client.swapIndexes([
          { indexes: [this.uid, temporary], rename: false },
        ]),
      );
    } finally {
      await this.client.deleteIndex(temporary).waitTask();
    }
    this.applied = keys;

    // Les modifications faites pendant la reconstruction ont pu n'atteindre
    // que l'ancien index : tout est remis dans la boîte d'envoi.
    const now = await this.prisma.product.findMany({ select: { id: true } });
    const all = [...new Set([...ids, ...now.map((row) => row.id)])];
    await this.prisma.$executeRaw`
      SELECT enqueue_search_product(id) FROM unnest(${all}::text[]) AS id`;
    // Un traitement déjà en cours peut ne pas voir ces lignes : on attend la
    // fin, puis on repasse.
    await this.flushing;
    if (!(await this.flush())) {
      throw new Error('Index reconstruit, mais la boîte d’envoi a échoué.');
    }
  }

  private async create(uid: string) {
    const task = await this.client
      .createIndex(uid, { primaryKey: 'id' })
      .waitTask({ timeout: TASK_TIMEOUT_MS });
    if (
      task.status !== 'succeeded' &&
      task.error?.code !== 'index_already_exists'
    ) {
      throw new Error(`Index « ${uid} » impossible à créer.`);
    }
  }

  private async wait(
    enqueued: ReturnType<Index['addDocuments']>,
  ): Promise<void> {
    const task = await enqueued.waitTask({ timeout: TASK_TIMEOUT_MS });
    if (task.status !== 'succeeded') {
      throw new Error(
        `Tâche Meilisearch échouée : ${task.error?.message ?? task.status}`,
      );
    }
  }

  private async filterableKeys(): Promise<string[]> {
    const rows = await this.prisma.attributeDefinition.findMany({
      where: { filterable: true },
      select: { key: true },
    });
    return [...new Set(rows.map((row) => row.key))].sort();
  }
}
