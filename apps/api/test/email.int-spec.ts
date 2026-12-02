// E-mails : file d'envoi, limites, journal sans adresse en clair, modèles
// échappés, envoi réel dans le worker (transport simulé : aucun message ne part).
import { ConfigService } from '@nestjs/config';
import { NestFastifyApplication } from '@nestjs/platform-fastify';
import { Test } from '@nestjs/testing';
import { EmailDeliveryService } from '../src/email/email-delivery.service.js';
import {
  EmailTransport,
  type OutgoingEmail,
} from '../src/email/email-transport.js';
import { EmailService, hashAddress } from '../src/email/email.service.js';
import { isDeliverableEmail, maskEmail } from '../src/email/mask.js';
import { render } from '../src/email/templates/index.js';
import { JobsWorker } from '../src/jobs/jobs.worker.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createTestApp } from './create-test-app.js';

const ALERT = { product: 'Turlutte Sele — 3,0', sku: 'DEMO-1', stock: 2 };

class FakeTransport {
  sent: OutgoingEmail[] = [];
  failWith: Error | null = null;
  async send(message: OutgoingEmail) {
    if (this.failWith) throw this.failWith;
    this.sent.push(message);
  }
}

describe('E-mails', () => {
  let app: NestFastifyApplication;
  let prisma: PrismaService;
  let email: EmailService;
  const transport = new FakeTransport();
  let delivery: EmailDeliveryService;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    email = app.get(EmailService);
    delivery = new EmailDeliveryService(
      prisma,
      transport as unknown as EmailTransport,
    );
  });

  beforeEach(async () => {
    await prisma.emailLog.deleteMany();
    transport.sent = [];
    transport.failWith = null;
  });

  afterAll(async () => {
    await prisma.emailLog.deleteMany();
    await prisma.$executeRawUnsafe('DROP SCHEMA IF EXISTS pgboss CASCADE');
    await app.close();
  });

  describe('masque et adresses', () => {
    it('masque l’adresse', () => {
      expect(maskEmail(' Olivier@Gmail.com ')).toBe('o•••@gmail.com');
    });
    it('refuse les adresses douteuses et les sauts de ligne', () => {
      for (const bad of [
        'pas une adresse',
        'a@b',
        'a@b.c\nBcc: x@y.z',
        'a b@c.d',
        '<a@b.c>',
        `${'a'.repeat(250)}@b.cd`,
      ]) {
        expect(isDeliverableEmail(bad), bad).toBe(false);
      }
      expect(isDeliverableEmail('client@example.com')).toBe(true);
    });
  });

  describe('modèles', () => {
    it('rédigent en français, avec des valeurs échappées', () => {
      const message = render('stock-bas', {
        ...ALERT,
        product: '<img src=x onerror=alert(1)> Turlutte',
      });
      expect(message.subject).toBe(
        'Stock bas : <img src=x onerror=alert(1)> Turlutte',
      );
      expect(message.html).not.toContain('<img');
      expect(message.html).toContain('&lt;img');
      expect(message.text).toContain("n'a plus que 2 en stock");
    });

    it('n’acceptent ni saut de ligne dans l’objet ni données manquantes', () => {
      expect(
        render('rupture-de-stock', { ...ALERT, product: 'A\r\nBcc: x@y.z' })
          .subject,
      ).not.toMatch(/[\r\n]/);
      expect(() => render('stock-bas', { product: 'x' })).toThrow();
    });
  });

  describe('mise en file', () => {
    it('journalise sans adresse en clair, puis dépose la tâche', async () => {
      const result = await email.send(
        'stock-bas',
        ' Admin@Example.com ',
        ALERT,
      );
      expect(result.status).toBe('QUEUED');
      const rows = await prisma.emailLog.findMany();
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({
        template: 'stock-bas',
        toMasked: 'a•••@example.com',
        toHash: hashAddress('admin@example.com'),
        status: 'QUEUED',
      });
      expect(JSON.stringify(rows)).not.toContain('admin@example.com');
    });

    it('refuse une adresse invalide ou des données inutilisables', async () => {
      expect((await email.send('stock-bas', 'nope', ALERT)).status).toBe(
        'REFUSED',
      );
      expect((await email.send('stock-bas', 'a@example.com', {})).status).toBe(
        'REFUSED',
      );
      expect(await prisma.emailLog.count()).toBe(0);
    });

    it('limite par adresse et par jour', async () => {
      const limit = app
        .get(ConfigService)
        .get<number>('EMAIL_LIMIT_PER_ADDRESS_PER_DAY')!;
      for (let i = 0; i < limit; i += 1) {
        expect(
          (await email.send('stock-bas', 'a@example.com', ALERT)).status,
        ).toBe('QUEUED');
      }
      const refused = await email.send('stock-bas', 'a@example.com', ALERT);
      expect(refused.status).toBe('LIMITED');
      // Une autre adresse n'est pas touchée.
      expect(
        (await email.send('stock-bas', 'b@example.com', ALERT)).status,
      ).toBe('QUEUED');
      const limited = await prisma.emailLog.findFirstOrThrow({
        where: { status: 'LIMITED' },
      });
      expect(limited.toMasked).toBe('a•••@example.com');
    });

    it('limite en tout et par heure', async () => {
      const config = app.get(ConfigService);
      const get = vi
        .spyOn(config, 'get')
        .mockImplementation(((key: string) =>
          key === 'EMAIL_LIMIT_PER_HOUR'
            ? 3
            : (
                ConfigService.prototype.get as never as (k: string) => unknown
              ).call(config, key)) as never);
      try {
        for (const name of ['a', 'b', 'c']) {
          expect(
            (await email.send('stock-bas', `${name}@example.com`, ALERT))
              .status,
          ).toBe('QUEUED');
        }
        expect(
          (await email.send('stock-bas', 'd@example.com', ALERT)).status,
        ).toBe('LIMITED');
      } finally {
        get.mockRestore();
      }
    });
  });

  describe('envoi réel (worker)', () => {
    it('envoie, puis passe le journal à SENT', async () => {
      const log = await prisma.emailLog.create({
        data: {
          template: 'stock-bas',
          toMasked: 'a•••@example.com',
          toHash: 'x',
          status: 'QUEUED',
        },
      });
      await delivery.deliver({
        logId: log.id,
        template: 'stock-bas',
        to: 'admin@example.com',
        data: ALERT,
      });
      expect(transport.sent).toHaveLength(1);
      expect(transport.sent[0]).toMatchObject({
        to: 'admin@example.com',
        subject: 'Stock bas : Turlutte Sele — 3,0',
      });
      const after = await prisma.emailLog.findUniqueOrThrow({
        where: { id: log.id },
      });
      expect(after.status).toBe('SENT');
      expect(after.sentAt).toBeInstanceOf(Date);
    });

    it('en cas de panne : journal FAILED sans adresse, erreur relancée pour réessayer', async () => {
      const log = await prisma.emailLog.create({
        data: {
          template: 'stock-bas',
          toMasked: 'a•••@example.com',
          toHash: 'x',
        },
      });
      transport.failWith = Object.assign(
        new Error('550 admin@example.com refusé'),
        { code: 'EENVELOPE' },
      );
      await expect(
        delivery.deliver({
          logId: log.id,
          template: 'stock-bas',
          to: 'admin@example.com',
          data: ALERT,
        }),
      ).rejects.toThrow();
      const after = await prisma.emailLog.findUniqueOrThrow({
        where: { id: log.id },
      });
      expect(after.status).toBe('FAILED');
      expect(after.error).toBe('Envoi impossible (EENVELOPE).');
      expect(after.error).not.toContain('admin@example.com');

      // Le réessai réussit : le journal passe à SENT.
      transport.failWith = null;
      await delivery.deliver({
        logId: log.id,
        template: 'stock-bas',
        to: 'admin@example.com',
        data: ALERT,
      });
      expect(
        (await prisma.emailLog.findUniqueOrThrow({ where: { id: log.id } }))
          .status,
      ).toBe('SENT');
    });

    it('un modèle inconnu échoue sans réessai', async () => {
      const log = await prisma.emailLog.create({
        data: {
          template: 'inconnu',
          toMasked: 'a•••@example.com',
          toHash: 'x',
        },
      });
      await expect(
        delivery.deliver({
          logId: log.id,
          template: 'inconnu' as never,
          to: 'a@example.com',
          data: {},
        }),
      ).resolves.toBeUndefined();
      expect(
        (await prisma.emailLog.findUniqueOrThrow({ where: { id: log.id } }))
          .status,
      ).toBe('FAILED');
    });

    it('de bout en bout : l’API dépose, le worker envoie', async () => {
      const { WorkerModule } = await import('../src/worker/worker.module.js');
      const moduleRef = await Test.createTestingModule({
        imports: [WorkerModule],
      })
        .overrideProvider(EmailTransport)
        .useValue(transport)
        .compile();
      await moduleRef.init();
      // Les tâches déposées par les tests précédents n'intéressent pas celui-ci.
      await prisma.$executeRawUnsafe(
        "DELETE FROM pgboss.job WHERE name = 'email.envoi'",
      );
      await moduleRef.get(JobsWorker).start();
      try {
        const result = await email.send(
          'rupture-de-stock',
          'admin@example.com',
          ALERT,
        );
        expect(result.status).toBe('QUEUED');
        const logId = (result as { logId: string }).logId;
        // D'autres tâches des tests précédents peuvent aussi partir : on cherche la nôtre.
        await vi.waitFor(
          () =>
            expect(transport.sent.map((m) => m.subject)).toContain(
              'Rupture de stock : Turlutte Sele — 3,0',
            ),
          { timeout: 20_000, interval: 250 },
        );
        await vi.waitFor(
          async () =>
            expect(
              (
                await prisma.emailLog.findUniqueOrThrow({
                  where: { id: logId },
                })
              ).status,
            ).toBe('SENT'),
          { timeout: 5_000, interval: 100 },
        );
      } finally {
        await moduleRef.close();
      }
    }, 40_000);
  });
});
