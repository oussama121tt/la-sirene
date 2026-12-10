// Alerte de réapprovisionnement (4.3) : inscription publique, puis un seul
// e-mail quand le stock remonte, jamais de SMS (voir CLAUDE.md).
import { NestFastifyApplication } from '@nestjs/platform-fastify';
import request from 'supertest';
import { EmailService } from '../src/email/email.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { RestockAlertEmailsService } from '../src/stock/restock-alert-emails.service.js';
import { resetCatalog } from './catalog-reset.js';
import { createTestApp } from './create-test-app.js';

const SHOP = 'http://localhost:3000';

describe('Alerte de réapprovisionnement (e2e)', () => {
  let app: NestFastifyApplication;
  let prisma: PrismaService;
  let email: EmailService;
  let worker: RestockAlertEmailsService;
  let agent: ReturnType<typeof request.agent>;
  let csrfToken: string;
  const send = vi.fn();

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    email = app.get(EmailService);
    worker = app.get(RestockAlertEmailsService);
    agent = request.agent(app.getHttpServer());
    const csrf = await agent.get('/api/csrf').set('Origin', SHOP);
    csrfToken = csrf.body.csrfToken;
  });

  function subscribe(variantId: string, body: Record<string, unknown>) {
    return agent
      .post(`/api/stock/variantes/${variantId}/alerte-reappro`)
      .set('Origin', SHOP)
      .set('X-CSRF-Token', csrfToken)
      .send(body);
  }

  beforeEach(async () => {
    await resetCatalog(prisma);
    await prisma.restockAlert.deleteMany();
    send.mockReset();
    send.mockResolvedValue({ status: 'QUEUED', logId: 'x' });
    vi.spyOn(email, 'send').mockImplementation(send);
  });

  afterAll(async () => {
    vi.restoreAllMocks();
    await app.close();
  });

  async function variant(stock: number) {
    const product = await prisma.product.create({
      data: {
        name: 'Canne Akami',
        slug: 'canne-akami-restock',
        status: 'ACTIVE',
        variants: { create: { sku: 'AKA-RESTOCK', label: '2,40 m', price: '49.900', stock } },
      },
      include: { variants: true },
    });
    return product.variants[0].id;
  }

  it('accepte une inscription quand la variante est en rupture', async () => {
    const variantId = await variant(0);
    const response = await subscribe(variantId, { email: 'client@exemple.com' });
    expect(response.status).toBe(200);
    expect(await prisma.restockAlert.count()).toBe(1);
  });

  it('ignore (sans créer de ligne) une variante déjà disponible', async () => {
    const variantId = await variant(5);
    const response = await subscribe(variantId, { email: 'client@exemple.com' });
    expect(response.status).toBe(200);
    expect(await prisma.restockAlert.count()).toBe(0);
  });

  it('refuse une adresse invalide', async () => {
    const variantId = await variant(0);
    const response = await subscribe(variantId, { email: 'pas-une-adresse' });
    expect(response.status).toBe(400);
  });

  it('une même adresse deux fois sur la même variante : une seule ligne', async () => {
    const variantId = await variant(0);
    const body = { email: 'client@exemple.com' };
    await subscribe(variantId, body);
    await subscribe(variantId, body);
    expect(await prisma.restockAlert.count()).toBe(1);
  });

  it('refuse un POST sans l’origine et le jeton CSRF attendus', async () => {
    const variantId = await variant(0);
    await request(app.getHttpServer())
      .post(`/api/stock/variantes/${variantId}/alerte-reappro`)
      .send({ email: 'client@exemple.com' })
      .expect(403);
  });

  it('envoie un seul e-mail quand le stock remonte, puis supprime la ligne', async () => {
    const variantId = await variant(0);
    await prisma.restockAlert.create({ data: { variantId, email: 'client@exemple.com' } });

    expect(await worker.run()).toBe(0); // Toujours en rupture : rien.
    expect(send).not.toHaveBeenCalled();

    await prisma.productVariant.update({ where: { id: variantId }, data: { stock: 3 } });
    expect(await worker.run()).toBe(1);
    expect(send).toHaveBeenCalledTimes(1);
    const [template, to] = send.mock.calls[0];
    expect(template).toBe('produit-de-retour');
    expect(to).toBe('client@exemple.com');
    expect(await prisma.restockAlert.count()).toBe(0);

    // La ligne est supprimée : un second passage ne renvoie rien.
    expect(await worker.run()).toBe(0);
    expect(send).toHaveBeenCalledTimes(1);
  });
});
