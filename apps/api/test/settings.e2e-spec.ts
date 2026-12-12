// Réglages de la boutique : API publique en cache, écriture réservée à ADMIN.
import { NestFastifyApplication } from '@nestjs/platform-fastify';
import request from 'supertest';
import { CacheInvalidationService } from '../src/cache-invalidation/cache-invalidation.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createClient, createUser, ORIGIN } from './admin-helpers.js';
import { createTestApp } from './create-test-app.js';

const valid = (updatedAt: string, extra: object = {}) => ({
  name: 'La Sirène',
  phone: '22 345 678',
  address: 'Rue du Port, Sfax',
  hours: 'Lun–Sam, 9 h – 18 h',
  deliveryTimes: 'Livraison en 2 à 4 jours.',
  returnsPolicy: 'Retour sous 7 jours.',
  about: 'Boutique de pêche.',
  defaultFee: '7.000',
  freeAbove: '150.000',
  feePerGovernorate: { Tunis: '5.000', Sfax: '9.000' },
  emailOrderReceived: true,
  emailOrderShipped: true,
  emailOrderCancelled: false,
  adminAlertEmail: 'Alertes@Example.com',
  updatedAt,
  ...extra,
});

describe('Réglages de la boutique', () => {
  let app: NestFastifyApplication;
  let prisma: PrismaService;
  let admin: Awaited<ReturnType<typeof createClient>>;

  const put = (client: typeof admin, body: object) =>
    client.agent
      .put('/api/admin/settings')
      .set('Origin', ORIGIN)
      .set('X-CSRF-Token', client.csrfToken)
      .send(body);

  const stamp = async () =>
    (await admin.get('/api/admin/settings').expect(200)).body
      .updatedAt as string;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    await prisma.shopSettings.deleteMany();
    admin = await createClient(app);
    await admin.login((await createUser(prisma)).email).expect(200);
  });

  afterAll(async () => {
    await prisma.shopSettings.deleteMany();
    await app.close();
  });

  it('publie des réglages par défaut, sans rien d’interne', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/settings')
      .expect(200);
    expect(res.body).toEqual({
      name: 'La Sirène',
      phone: null,
      address: null,
      hours: null,
      deliveryTimes: null,
      returnsPolicy: null,
      about: null,
      banner: {
        title: "L'aventure commence ici.",
        slogan: 'PÊCHE • CAMPING • OUTDOOR',
        text: 'Équipez vos passions, vivez vos aventures.',
        ctaLabel: 'Découvrir nos produits',
        ctaHref: '/produits',
      },
      social: { facebook: null, instagram: null, tiktok: null },
      shipping: { defaultFee: null, freeAbove: null, perGovernorate: {} },
    });
    expect(res.headers['cache-control']).toMatch(/max-age|s-maxage/);
  });

  it('l’administrateur modifie, la boutique lit, le cache est prévenu', async () => {
    const invalidate = vi.spyOn(
      app.get(CacheInvalidationService),
      'invalidate',
    );
    const res = await put(admin, valid(await stamp())).expect(200);
    expect(res.body).toMatchObject({
      phone: '+21622345678',
      defaultFee: '7.000',
      freeAbove: '150.000',
      feePerGovernorate: { Sfax: '9.000', Tunis: '5.000' },
      emailOrderCancelled: false,
      adminAlertEmail: 'alertes@example.com',
    });
    expect(invalidate).toHaveBeenCalledWith('settings');

    const publicView = (
      await request(app.getHttpServer()).get('/api/settings').expect(200)
    ).body;
    expect(publicView).toMatchObject({
      phone: '+21622345678',
      address: 'Rue du Port, Sfax',
      shipping: {
        defaultFee: '7.000',
        freeAbove: '150.000',
        perGovernorate: { Sfax: '9.000', Tunis: '5.000' },
      },
    });
    // Rien d'interne dans la réponse publique.
    expect(JSON.stringify(publicView)).not.toMatch(/alertes@|email|updatedAt/i);
    invalidate.mockRestore();
  });

  it('refuse une modification périmée (409)', async () => {
    const old = await stamp();
    await put(admin, valid(old, { about: 'Nouvelle version' })).expect(200);
    const res = await put(admin, valid(old, { about: 'Écrasement' })).expect(
      409,
    );
    expect(res.body.code).toBe('STALE');
  });

  it('un champ vide est absent : il n’est pas affiché', async () => {
    await put(
      admin,
      valid(await stamp(), {
        address: '  ',
        hours: '',
        phone: '',
        defaultFee: '',
        freeAbove: null,
        feePerGovernorate: null,
        adminAlertEmail: '',
      }),
    ).expect(200);
    const view = (await request(app.getHttpServer()).get('/api/settings')).body;
    expect(view).toMatchObject({
      address: null,
      hours: null,
      phone: null,
      shipping: { defaultFee: null, freeAbove: null, perGovernorate: {} },
    });
  });

  it.each([
    ['numéro non tunisien', { phone: '+33 6 12 34 56 78' }],
    ['frais avec une virgule', { defaultFee: '7,000' }],
    ['frais négatifs', { defaultFee: '-1' }],
    ['frais trop précis', { defaultFee: '7.0001' }],
    ['gouvernorat inconnu', { feePerGovernorate: { Atlantide: '5.000' } }],
    ['frais de gouvernorat invalide', { feePerGovernorate: { Tunis: 'cinq' } }],
    ['e-mail invalide', { adminAlertEmail: 'pas un e-mail' }],
    ['nom absent', { name: '' }],
    ['texte démesuré', { about: 'a'.repeat(4001) }],
    ['booléen invalide', { emailOrderShipped: 'oui' }],
    ['champ inconnu', { role: 'ADMIN' }],
  ])('refuse : %s', async (_, extra) => {
    await put(admin, valid(await stamp(), extra)).expect(400);
  });

  it('garde le texte brut : le HTML n’est jamais interprété, les contrôles sont retirés', async () => {
    await put(
      admin,
      valid(await stamp(), {
        about: '  <b>Gras</b>\u0000\r\n<script>x</script> ',
      }),
    ).expect(200);
    const { about } = (await request(app.getHttpServer()).get('/api/settings'))
      .body;
    expect(about).toBe('<b>Gras</b>\n<script>x</script>');
  });

  it('le journal ne garde pas l’e-mail de l’équipe', async () => {
    const log = await prisma.auditLog.findFirstOrThrow({
      where: { action: 'settings.update' },
      orderBy: { createdAt: 'desc' },
    });
    expect(JSON.stringify(log)).not.toContain('@example.com');
    expect(log).toMatchObject({ entity: 'ShopSettings', entityId: 'shop' });
  });

  it('seul ADMIN lit et modifie (EMPLOYE : 403, sans session : 401)', async () => {
    for (const role of ['EMPLOYE'] as const) {
      const client = await createClient(app);
      await client.login((await createUser(prisma, role)).email).expect(200);
      await client.get('/api/admin/settings').expect(403);
      await put(client, valid(await stamp())).expect(403);
    }
    await request(app.getHttpServer()).get('/api/admin/settings').expect(401);
  });

  describe('bannière de l’accueil et réseaux sociaux', () => {
    it('les textes et le bouton se modifient, la boutique les lit', async () => {
      await put(
        admin,
        valid(await stamp(), {
          heroTitle: 'Nouveau titre',
          heroCtaLabel: 'Voir les promos',
          heroCtaHref: '/promos',
          socialFacebook: 'https://www.facebook.com/lasirene',
          socialInstagram: 'https://instagram.com/lasirene',
        }),
      ).expect(200);
      const { body } = await request(app.getHttpServer())
        .get('/api/settings')
        .expect(200);
      expect(body.banner).toMatchObject({
        title: 'Nouveau titre',
        slogan: 'PÊCHE • CAMPING • OUTDOOR',
        ctaLabel: 'Voir les promos',
        ctaHref: '/promos',
      });
      expect(body.social).toEqual({
        facebook: 'https://www.facebook.com/lasirene',
        instagram: 'https://instagram.com/lasirene',
        tiktok: null,
      });
    });

    it.each([
      ['https://evil.example/x'],
      ['//evil.example'],
      ['/\\evil.example'],
      ['/%2F/evil.example'],
      ['javascript:alert(1)'],
      ['promos'],
      ['/api/orders'],
      ['/admin/connexion'],
      ['/promos x'],
      ['/promos\tx'],
    ])('refuse le lien du bouton %s', async (href) => {
      await put(admin, valid(await stamp(), { heroCtaHref: href })).expect(400);
    });

    it('refuse un texte de bouton de plus de 30 caractères', async () => {
      await put(
        admin,
        valid(await stamp(), { heroCtaLabel: 'x'.repeat(31) }),
      ).expect(400);
      await put(
        admin,
        valid(await stamp(), { heroCtaLabel: 'x'.repeat(30) }),
      ).expect(200);
    });

    it.each([
      ['socialFacebook', 'http://facebook.com/x'],
      ['socialFacebook', 'https://instagram.com/x'],
      ['socialFacebook', 'https://facebook.com.evil.example/x'],
      ['socialInstagram', 'https://user:pass@instagram.com/x'],
      ['socialInstagram', 'javascript:alert(1)'],
      ['socialTiktok', 'https://tiktok.com:8443/@x'],
      ['socialTiktok', 'tiktok.com/@x'],
      ['socialTiktok', 'https://tiktok.com/@x y'],
    ])('refuse %s = %s', async (key, value) => {
      await put(admin, valid(await stamp(), { [key]: value })).expect(400);
    });

    it('un champ vidé revient à la valeur par défaut ou masqué', async () => {
      await put(admin, valid(await stamp())).expect(200);
      const { body } = await request(app.getHttpServer())
        .get('/api/settings')
        .expect(200);
      expect(body.banner.title).toBe("L'aventure commence ici.");
      expect(body.social.facebook).toBeNull();
    });
  });

  describe('pages légales', () => {
    const page = async (slug: string) =>
      (await request(app.getHttpServer()).get(`/api/legal/${slug}`).expect(200))
        .body as { title: string; blocks: unknown[] };
    const text = (body: unknown) => JSON.stringify(body);

    it('par défaut : textes modèles, champs vides masqués, aucun crochet', async () => {
      await prisma.shopSettings.deleteMany();
      for (const slug of [
        'cgv',
        'mentions-legales',
        'confidentialite',
        'cookies',
      ]) {
        const body = await page(slug);
        expect(body.title).not.toBe('');
        expect(body.blocks.length).toBeGreaterThan(3);
        expect(text(body)).not.toMatch(/\[[A-Za-zÉÀ][^\]"{]*\]/);
      }
      expect(text(await page('cgv'))).toContain('Paiement');
    });

    it('l’e-mail de contact légal doit être une adresse valide', async () => {
      await put(
        admin,
        valid(await stamp(), { legalEmail: 'pas-un-email' }),
      ).expect(400);
    });

    it('page inconnue : 400, jamais de lecture de fichier', async () => {
      for (const slug of ['inconnue', '..%2f..%2fetc%2fpasswd', 'CGV']) {
        await request(app.getHttpServer())
          .get(`/api/legal/${slug}`)
          .expect((res) => expect([400, 404]).toContain(res.status));
      }
    });

    it('les champs remplis apparaissent ; un texte de remplacement l’emporte ; le HTML reste du texte', async () => {
      await put(
        admin,
        valid(await stamp(), {
          legalName: 'Sirène SARL',
          legalEmail: 'contact@example.tn',
          returnDelay: '7 jours',
          cgvText:
            '## Mes CGV\n\n### Un\n\nBonjour <script>alert(1)</script> [Raison sociale]',
        }),
      ).expect(200);
      const mentions = text(await page('mentions-legales'));
      expect(mentions).toContain('Sirène SARL');
      expect(mentions).toContain('contact@example.tn');
      expect(mentions).not.toContain('Matricule fiscal');
      const cgv = await page('cgv');
      expect(cgv.title).toBe('Mes CGV');
      expect(text(cgv)).toContain('<script>alert(1)</script> Sirène SARL');
      // Vider le remplacement rend le texte modèle.
      await put(
        admin,
        valid(await stamp(), { legalName: 'Sirène SARL' }),
      ).expect(200);
      expect((await page('cgv')).title).toBe(
        'Conditions générales de vente – La Sirène',
      );
    });

    it('les textes complets ne passent pas dans le journal d’audit', async () => {
      await put(
        admin,
        valid(await stamp(), { cgvText: 'Texte très particulier 4242' }),
      ).expect(200);
      const logs = await prisma.auditLog.findMany({
        where: { action: 'settings.update' },
      });
      expect(JSON.stringify(logs)).not.toContain('Texte très particulier 4242');
    });

    it('la liste publique des réglages n’expose pas les champs légaux bruts', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/settings')
        .expect(200);
      for (const key of ['cgvText', 'legalEmail', 'taxId', 'hostName']) {
        expect(res.body).not.toHaveProperty(key);
      }
    });
  });
});
