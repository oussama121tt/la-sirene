// Étape I (4.8) : origines configurables (plusieurs valeurs), relayées par
// Next (voir src/proxy.ts de la boutique et de l'admin) — ici, directement
// contre l'API, pour ne dépendre d'aucun front.
import { Body, Controller, Post } from '@nestjs/common';
import { NestFastifyApplication } from '@nestjs/platform-fastify';
import request from 'supertest';
import { createTestApp } from './create-test-app.js';

@Controller('test')
class TestController {
  @Post('echo')
  echo(@Body() body: unknown) {
    return body;
  }
}

describe('CSRF : origines autorisées (e2e)', () => {
  let app: NestFastifyApplication;
  const http = () => request(app.getHttpServer());

  beforeAll(async () => {
    process.env.CORS_ORIGINS =
      'http://localhost:3000,http://192.168.1.20:3000';
    app = await createTestApp({ controllers: [TestController] });
  });

  afterAll(async () => {
    await app.close();
    process.env.CORS_ORIGINS = 'http://localhost:3000';
  });

  async function csrfToken(origin: string) {
    const res = await http().get('/api/csrf').set('Origin', origin);
    const cookie = /csrf_token=([^;]+)/.exec(
      res.headers['set-cookie']?.[0] ?? '',
    )?.[1];
    return { token: res.body.csrfToken as string, cookie: cookie ?? '' };
  }

  it('accepte une seconde origine listée dans CORS_ORIGINS', async () => {
    const origin = 'http://192.168.1.20:3000';
    const { token, cookie } = await csrfToken(origin);

    await http()
      .post('/api/test/echo')
      .set('Origin', origin)
      .set('Cookie', `csrf_token=${cookie}`)
      .set('x-csrf-token', token)
      .send({ ok: true })
      .expect(201);
  });

  it('refuse une origine absente de CORS_ORIGINS, même avec un jeton valide', async () => {
    const allowed = 'http://localhost:3000';
    const { token, cookie } = await csrfToken(allowed);

    await http()
      .post('/api/test/echo')
      .set('Origin', 'http://attaquant.example')
      .set('Cookie', `csrf_token=${cookie}`)
      .set('x-csrf-token', token)
      .send({ ok: true })
      .expect(403);
  });
});
