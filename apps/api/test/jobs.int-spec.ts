// Tâches de fond : purges, worker (files, planification, réessais) et file des
// échecs consultable. Base et Meilisearch de test réels.
import { NestFastifyApplication } from '@nestjs/platform-fastify';
import { Test } from '@nestjs/testing';
import { mkdtemp, rm, utimes } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createUser } from './admin-helpers.js';
import { createClient } from './admin-helpers.js';
import { BossService } from '../src/jobs/boss.service.js';
import { DEAD_LETTER, JOB, JOBS } from '../src/jobs/jobs.constants.js';
import { JobsWorker } from '../src/jobs/jobs.worker.js';
import { PurgeService } from '../src/jobs/purge.service.js';
import { LocalStorageService } from '../src/media/local-storage.service.js';
import { EmailDeliveryService } from '../src/email/email-delivery.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { resetCatalog } from './catalog-reset.js';
import { createTestApp } from './create-test-app.js';

const DAY = 24 * 60 * 60_000;
const NOW = new Date('2026-12-02T12:00:00Z');
const ago = (ms: number) => new Date(NOW.getTime() - ms);
const UUID = (n: number) =>
  `00000000-0000-0000-0000-${String(n).padStart(12, '0')}`;

describe('Purges', () => {
  let app: NestFastifyApplication;
  let prisma: PrismaService;
  let dir: string;
  let storage: LocalStorageService;
  let purge: PurgeService;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    dir = await mkdtemp(join(tmpdir(), 'purge-'));
    storage = new LocalStorageService(dir);
    purge = new PurgeService(prisma, storage);
  });

  afterAll(async () => {
    await rm(dir, { recursive: true, force: true });
    await resetCatalog(prisma);
    await app.close();
  });

  it('efface les sessions d’administration périmées, pas les autres', async () => {
    await prisma.adminSession.deleteMany();
    const user = await createUser(prisma);
    const make = (token: string, data: object) =>
      prisma.adminSession.create({
        data: {
          adminUserId: user.id,
          tokenHash: token,
          expiresAt: ago(-DAY),
          ...data,
        },
      });
    await make('active', {});
    await make('expiree-recemment', { expiresAt: ago(2 * 60 * 60_000) });
    await make('expiree-depuis-longtemps', { expiresAt: ago(3 * DAY) });
    await make('revoquee-recemment', { revokedAt: ago(DAY) });
    await make('revoquee-depuis-longtemps', { revokedAt: ago(8 * DAY) });

    expect(await purge.adminSessions(NOW)).toBe(2);
    const left = (await prisma.adminSession.findMany()).map((s) => s.tokenHash);
    expect(left.sort()).toEqual(
      ['active', 'expiree-recemment', 'revoquee-recemment'].sort(),
    );
  });

  it('efface les clés d’idempotence de plus de 30 jours', async () => {
    await prisma.stockOperation.deleteMany();
    const user = await createUser(prisma);
    for (const [key, age] of [
      ['vieille', 31 * DAY],
      ['recente', 29 * DAY],
    ] as const) {
      await prisma.stockOperation.create({
        data: {
          key,
          actorId: user.id,
          kind: 'ADJUST',
          payloadHash: 'x',
          createdAt: ago(age),
        },
      });
    }
    expect(await purge.idempotencyKeys(NOW)).toBe(1);
    expect(
      (await prisma.stockOperation.findMany()).map(
        (operation) => operation.key,
      ),
    ).toEqual(['recente']);
  });

  it('efface les aperçus d’import expirés, jamais un import appliqué', async () => {
    const base = {
      userId: 'u',
      userName: 'Testeur',
      fileName: 'a.xlsx',
      sha256: 'x',
      counts: {},
      errors: [],
    };
    await prisma.importJob.deleteMany();
    await prisma.importJob.createMany({
      data: [
        { ...base, status: 'PREVIEWED', expiresAt: ago(60_000) },
        { ...base, status: 'PREVIEWED', expiresAt: ago(-60_000) },
        { ...base, status: 'APPLIED', expiresAt: ago(60_000) },
      ],
    });
    expect(await purge.importPreviews(NOW)).toBe(1);
    expect(await prisma.importJob.count()).toBe(2);
    await prisma.importJob.deleteMany();
  });

  it('efface les images orphelines de plus de 24 h, rien d’autre', async () => {
    const used = `products/${UUID(1)}`;
    const files = [
      [`${used}-400.webp`, 3 * DAY], // référencée
      [`products/${UUID(2)}-400.webp`, 3 * DAY], // orpheline, ancienne
      [`products/${UUID(2)}-800.webp`, 3 * DAY],
      [`products/${UUID(3)}-400.webp`, 60 * 60_000], // orpheline mais récente
      [`categories/${UUID(4)}-1600.webp`, 2 * DAY], // orpheline, ancienne
      [`hero/${UUID(5)}-1600.webp`, 3 * DAY], // bannière, référencée
      [`hero/${UUID(6)}-800.webp`, 3 * DAY], // bannière orpheline, ancienne
      ['notes/reglement.txt', 5 * DAY], // pas une image de l'API
      ['products/fichier-a-moi.webp', 5 * DAY],
    ] as const;
    for (const [key, age] of files) {
      await storage.save(key, Buffer.from('x'));
      const when = ago(age);
      await utimes(join(dir, key), when, when);
    }
    const category = await prisma.category.create({
      data: { name: 'Photo', slug: 'photo', type: 'FAMILY', imageKey: used },
    });
    await prisma.heroImage.deleteMany();
    await prisma.heroImage.create({
      data: { slot: 1, imageKey: `hero/${UUID(5)}` },
    });

    expect(await purge.orphanImages(NOW)).toBe(4);
    const left = (await storage.list()).map((file) => file.key).sort();
    expect(left).toEqual(
      [
        `${used}-400.webp`,
        `hero/${UUID(5)}-1600.webp`,
        `products/${UUID(3)}-400.webp`,
        'notes/reglement.txt',
        'products/fichier-a-moi.webp',
      ].sort(),
    );
    await prisma.category.delete({ where: { id: category.id } });
    await prisma.heroImage.deleteMany();
  });

  it('la liste du stockage est vide quand le dossier n’existe pas', async () => {
    expect(await new LocalStorageService(join(dir, 'absent')).list()).toEqual(
      [],
    );
  });
});

describe('Worker', () => {
  let app: NestFastifyApplication;
  let prisma: PrismaService;
  let worker: JobsWorker;
  let boss: Awaited<ReturnType<BossService['get']>>;
  let moduleRef: Awaited<
    ReturnType<ReturnType<typeof Test.createTestingModule>['compile']>
  >;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    // Une exécution interrompue (Docker arrêté, suite tuée) peut laisser le
    // schéma pgboss en place sans passer par afterAll : une tâche déjà en
    // échec d'une fois précédente ferait croire qu'une nouvelle a échoué
    // plus vite qu'en réalité. On repart donc d'un schéma vide.
    await prisma.$executeRawUnsafe('DROP SCHEMA IF EXISTS pgboss CASCADE');
    const { WorkerModule } = await import('../src/worker/worker.module.js');
    moduleRef = await Test.createTestingModule({
      imports: [WorkerModule],
    }).compile();
    // NODE_ENV=test : le worker ne démarre pas tout seul.
    await moduleRef.init();
    worker = moduleRef.get(JobsWorker);
    boss = await worker.start();
  }, 60_000);

  afterAll(async () => {
    await moduleRef.close();
    await prisma.$executeRawUnsafe('DROP SCHEMA IF EXISTS pgboss CASCADE');
    await app.close();
  });

  it('crée une file par tâche, avec réessais à délai croissant', async () => {
    for (const job of JOBS) {
      const queue = await boss.getQueue(job.name);
      expect(queue, job.name).toMatchObject({
        retryLimit: job.retryLimit,
        retryDelay: job.retryDelay,
        retryBackoff: true,
        retryDelayMax: job.retryDelayMax,
        deadLetter: DEAD_LETTER,
      });
    }
  });

  it('planifie les tâches périodiques', async () => {
    const schedules = (await boss.getSchedules()).map((s) => s.name);
    for (const job of JOBS.filter((entry) => entry.cron)) {
      expect(schedules).toContain(job.name);
    }
  });

  it('exécute une tâche déposée, hors de l’API', async () => {
    const worked = vi
      .spyOn(moduleRef.get(PurgeService), 'importPreviews')
      .mockResolvedValue(0);
    await boss.send(JOB.purgePreviews, null);
    await vi.waitFor(() => expect(worked).toHaveBeenCalled(), {
      timeout: 15_000,
      interval: 250,
    });
    worked.mockRestore();
  }, 30_000);

  it('les e-mails en file partent vite : 6 e-mails, pas un toutes les 5 s', async () => {
    const delivered: string[] = [];
    const deliver = vi
      .spyOn(moduleRef.get(EmailDeliveryService), 'deliver')
      .mockImplementation(async (job) => {
        delivered.push(job.logId);
      });
    const started = Date.now();
    for (let i = 0; i < 6; i++) {
      await boss.send(JOB.email, {
        logId: `mail-${i}`,
        template: 'x',
        to: 'a@b.c',
        data: {},
      });
    }
    await vi.waitFor(() => expect(delivered).toHaveLength(6), {
      timeout: 15_000,
      interval: 250,
    });
    // À 5 s par e-mail, le dernier partirait après 25 s.
    expect(Date.now() - started).toBeLessThan(10_000);
    deliver.mockRestore();
  }, 30_000);

  it('reprend une tâche en échec, puis la range dans la file des échecs', async () => {
    let attempts = 0;
    await boss.createQueue('test.echec', {
      retryLimit: 2,
      retryDelay: 1,
      retryBackoff: true,
      deadLetter: DEAD_LETTER,
    });
    await boss.work('test.echec', { pollingIntervalSeconds: 1 }, async () => {
      attempts += 1;
      throw new Error('panne de démonstration');
    });
    await boss.send('test.echec', null);

    // Premier essai + 2 réessais, puis l'échec est consultable (ADMIN seulement).
    const admin = await createClient(app);
    const user = await createUser(prisma);
    await admin.login(user.email).expect(200);
    const failed = await vi.waitFor(
      async () => {
        const res = await admin.get('/api/admin/jobs/failed').expect(200);
        expect(res.body.items.length).toBeGreaterThan(0);
        return res.body.items[0];
      },
      { timeout: 25_000, interval: 500 },
    );
    expect(attempts).toBe(3);
    expect(failed).toMatchObject({
      task: 'test.echec',
      message: expect.stringContaining('panne de démonstration'),
    });
    // La pile d'appels n'est jamais exposée.
    expect(JSON.stringify(failed)).not.toContain('at ');
  }, 40_000);

  it('détail d’un échec, puis relance : la tâche repart dans sa file d’origine', async () => {
    let calls = 0;
    await boss.createQueue('test.echec2', {
      // Un seul essai : le premier échec part directement en file des échecs.
      retryLimit: 0,
      retryDelay: 1,
      deadLetter: DEAD_LETTER,
    });
    await boss.work('test.echec2', { pollingIntervalSeconds: 1 }, async () => {
      calls += 1;
      if (calls === 1) {
        throw new Error('panne, puis ça repart');
      }
    });
    await boss.send('test.echec2', null);

    const admin = await createClient(app);
    const user = await createUser(prisma);
    await admin.login(user.email).expect(200);
    const failed = await vi.waitFor(
      async () => {
        const res = await admin.get('/api/admin/jobs/failed').expect(200);
        const item = res.body.items.find(
          (entry: { task: string }) => entry.task === 'test.echec2',
        );
        expect(item).toBeDefined();
        return item;
      },
      { timeout: 25_000, interval: 500 },
    );

    const detail = await admin
      .get(`/api/admin/jobs/failed/${failed.id}`)
      .expect(200);
    expect(detail.body).toMatchObject({
      task: 'test.echec2',
      message: expect.stringContaining('panne, puis ça repart'),
    });
    // Jamais la charge brute de la tâche (données de clients potentielles).
    expect(detail.body).not.toHaveProperty('data');

    await admin.post(`/api/admin/jobs/failed/${failed.id}/relancer`).expect(204);

    // La tâche a bien été réinjectée dans sa file d’origine et y a réussi.
    await vi.waitFor(() => expect(calls).toBe(2), {
      timeout: 15_000,
      interval: 250,
    });
    const after = await admin.get('/api/admin/jobs/failed').expect(200);
    expect(
      after.body.items.some(
        (entry: { task: string }) => entry.task === 'test.echec2',
      ),
    ).toBe(false);

    await admin.get('/api/admin/jobs/failed/inconnu').expect(404);
    await admin.post('/api/admin/jobs/failed/inconnu/relancer').expect(404);
  }, 40_000);

  it('la file des échecs est réservée à l’administrateur', async () => {
    const other = await createUser(prisma, 'EMPLOYE');
    const client = await createClient(app);
    await client.login(other.email).expect(200);
    await client.get('/api/admin/jobs/failed').expect(403);
    await (await createClient(app)).get('/api/admin/jobs/failed').expect(401);
  });

  it('les tâches du worker lèvent une erreur quand le travail échoue', async () => {
    const handlers = worker.handlers();
    const search = moduleRef.get(
      (await import('../src/search/search-index.service.js'))
        .SearchIndexService,
    );
    const flush = vi.spyOn(search, 'flush').mockResolvedValue(false);
    await expect(
      handlers[JOB.searchOutbox](undefined as never),
    ).rejects.toThrow('boîte d’envoi');
    flush.mockRestore();
  });
});
