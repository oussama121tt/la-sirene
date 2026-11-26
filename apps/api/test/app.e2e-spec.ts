import { Body, Controller, Get, Post } from '@nestjs/common';
import { NestFastifyApplication } from '@nestjs/platform-fastify';
import request from 'supertest';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createTestApp } from './create-test-app.js';

// Routes qui n'existent que dans les tests.
@Controller('test')
class TestController {
  @Get('boom')
  boom() {
    // Erreur avec statusCode : Nest renverrait son message sans notre filtre.
    throw Object.assign(new Error('detail-secret'), { statusCode: 500 });
  }

  @Post('echo')
  echo(@Body() body: unknown) {
    return body;
  }
}

describe('API (e2e)', () => {
  let app: NestFastifyApplication;
  const http = () => request(app.getHttpServer());

  beforeAll(async () => {
    app = await createTestApp({ controllers: [TestController] });
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /api/health renvoie 200 avec la base et Meilisearch', async () => {
    const res = await http().get('/api/health').expect(200);
    expect(res.body).toEqual({ status: 'ok', db: 'ok', search: 'ok' });
  });

  it('envoie les en-têtes de sécurité', async () => {
    const res = await http().get('/api/health');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['content-security-policy']).toContain(
      "default-src 'none'",
    );
  });

  it('autorise une origine listée, avec les credentials', async () => {
    const res = await http()
      .get('/api/health')
      .set('Origin', 'http://localhost:3000');
    expect(res.headers['access-control-allow-origin']).toBe(
      'http://localhost:3000',
    );
    expect(res.headers['access-control-allow-credentials']).toBe('true');
  });

  it('n’envoie pas Access-Control-Allow-Origin à une autre origine', async () => {
    const simple = await http()
      .get('/api/health')
      .set('Origin', 'https://pirate.example');
    expect(simple.headers['access-control-allow-origin']).toBeUndefined();

    const preflight = await http()
      .options('/api/health')
      .set('Origin', 'https://pirate.example')
      .set('Access-Control-Request-Method', 'DELETE');
    expect(preflight.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('refuse un corps de plus de 1 Mo (413)', async () => {
    // inject : sans réseau, la connexion ne peut pas être coupée en plein envoi.
    const res = await app
      .getHttpAdapter()
      .getInstance()
      .inject({
        method: 'POST',
        url: '/api/test/echo',
        payload: { data: 'a'.repeat(1024 * 1024) },
      });
    expect(res.statusCode).toBe(413);
  });

  it('ne détaille jamais une erreur 500', async () => {
    const res = await http().get('/api/test/boom').expect(500);
    expect(res.body).toEqual({
      statusCode: 500,
      message: 'Erreur interne du serveur',
    });
    expect(res.text).not.toContain('detail-secret');
  });
});

describe('API (e2e) avec une dépendance en panne', () => {
  let app: NestFastifyApplication;

  afterEach(async () => {
    await app.close();
  });

  it('renvoie 503 sans détail quand la base est en panne', async () => {
    app = await createTestApp({
      override: (builder) =>
        builder.overrideProvider(PrismaService).useValue({
          $queryRaw: () => Promise.reject(new Error('detail-secret')),
        }),
    });
    const res = await request(app.getHttpServer())
      .get('/api/health')
      .expect(503);
    expect(res.body).toEqual({ status: 'error', db: 'error', search: 'ok' });
    expect(res.text).not.toContain('detail-secret');
  });

  it('renvoie 503 quand Meilisearch est injoignable', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockRejectedValue(new Error('detail-secret'));
    app = await createTestApp();
    const res = await request(app.getHttpServer())
      .get('/api/health')
      .expect(503);
    expect(res.body).toEqual({ status: 'error', db: 'ok', search: 'error' });
    fetchSpy.mockRestore();
  });
});
