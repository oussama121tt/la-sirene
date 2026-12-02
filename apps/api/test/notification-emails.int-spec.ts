// Alertes de stock par e-mail : une fois chacune, seulement avec une adresse,
// jamais pour une alerte ancienne.
import { NestFastifyApplication } from '@nestjs/platform-fastify';
import { EmailService } from '../src/email/email.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { NotificationEmailsService } from '../src/stock/notification-emails.service.js';
import { resetCatalog } from './catalog-reset.js';
import { createTestApp } from './create-test-app.js';

describe('Alertes de stock par e-mail', () => {
  let app: NestFastifyApplication;
  let prisma: PrismaService;
  let service: NotificationEmailsService;
  let email: EmailService;
  let variantId: string;
  const send = vi.fn();

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    email = app.get(EmailService);
    service = app.get(NotificationEmailsService);
    await resetCatalog(prisma);
    const family = await prisma.category.create({
      data: { name: 'Leurres', slug: 'leurres', type: 'FAMILY' },
    });
    const product = await prisma.product.create({
      data: {
        name: 'Turlutte test',
        slug: 'turlutte-test',
        status: 'ACTIVE',
        categories: { create: { categoryId: family.id } },
        variants: {
          create: {
            sku: 'TUR-1',
            label: '3,0 · Orange',
            price: '10.000',
            stock: 2,
          },
        },
      },
      include: { variants: true },
    });
    variantId = product.variants[0].id;
  });

  beforeEach(async () => {
    await prisma.adminNotification.deleteMany();
    await prisma.shopSettings.deleteMany();
    send.mockReset();
    send.mockResolvedValue({ status: 'QUEUED', logId: 'x' });
    vi.spyOn(email, 'send').mockImplementation(send);
  });

  afterAll(async () => {
    vi.restoreAllMocks();
    await prisma.adminNotification.deleteMany();
    await prisma.shopSettings.deleteMany();
    await resetCatalog(prisma);
    await app.close();
  });

  const notify = (type: 'LOW_STOCK' | 'OUT_OF_STOCK', createdAt = new Date()) =>
    prisma.adminNotification.create({
      data: { type, variantId, message: 'alerte', createdAt },
    });
  const setAddress = (adminAlertEmail: string | null) =>
    prisma.shopSettings.upsert({
      where: { id: 'shop' },
      create: { id: 'shop', adminAlertEmail },
      update: { adminAlertEmail },
    });

  it('sans adresse : rien ne part, rien n’est marqué', async () => {
    await notify('LOW_STOCK');
    expect(await service.run()).toBe(0);
    expect(send).not.toHaveBeenCalled();
    expect((await prisma.adminNotification.findFirstOrThrow()).delivery).toBe(
      'PENDING',
    );
  });

  it('envoie une alerte de stock bas et une de rupture, avec le produit et la référence', async () => {
    await setAddress('equipe@example.com');
    await notify('LOW_STOCK');
    await notify('OUT_OF_STOCK');
    expect(await service.run()).toBe(2);
    expect(send).toHaveBeenCalledTimes(2);
    const calls = send.mock.calls.map(([template, to, data]) => ({
      template,
      to,
      data,
    }));
    expect(calls.map((call) => call.template).sort()).toEqual([
      'rupture-de-stock',
      'stock-bas',
    ]);
    for (const call of calls) {
      expect(call.to).toBe('equipe@example.com');
      expect(call.data).toEqual({
        product: 'Turlutte test — 3,0 · Orange',
        sku: 'TUR-1',
        stock: 2,
      });
    }
    const states = await prisma.adminNotification.findMany();
    expect(states.every((row) => row.delivery === 'SENT')).toBe(true);
  });

  it('une seule fois : le passage suivant n’envoie rien', async () => {
    await setAddress('equipe@example.com');
    await notify('LOW_STOCK');
    expect(await service.run()).toBe(1);
    expect(await service.run()).toBe(0);
    expect(send).toHaveBeenCalledTimes(1);
  });

  it('une alerte de plus de 24 h est laissée de côté', async () => {
    await setAddress('equipe@example.com');
    await notify('LOW_STOCK', new Date(Date.now() - 25 * 60 * 60_000));
    expect(await service.run()).toBe(0);
    expect(send).not.toHaveBeenCalled();
  });

  it('refusée par une limite ou une adresse invalide : marquée en échec, pas renvoyée', async () => {
    await setAddress('equipe@example.com');
    await notify('LOW_STOCK');
    send.mockResolvedValue({ status: 'LIMITED', logId: 'y' });
    expect(await service.run()).toBe(0);
    expect((await prisma.adminNotification.findFirstOrThrow()).delivery).toBe(
      'FAILED',
    );
    send.mockResolvedValue({ status: 'QUEUED', logId: 'z' });
    expect(await service.run()).toBe(0);
    expect(send).toHaveBeenCalledTimes(1);
  });
});
