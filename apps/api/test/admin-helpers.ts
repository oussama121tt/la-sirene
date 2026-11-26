import { NestFastifyApplication } from '@nestjs/platform-fastify';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { hashPassword } from '../src/auth/password.js';
import type { AdminRole } from '../src/generated/prisma/client.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

export const ORIGIN = 'http://localhost:3002';
export const PASSWORD = 'Sirene2026';

export async function createUser(
  prisma: PrismaService,
  role: AdminRole = 'ADMIN',
) {
  return prisma.adminUser.create({
    data: {
      email: `test-${randomUUID()}@example.com`,
      name: 'Testeur',
      role,
      passwordHash: await hashPassword(PASSWORD),
    },
  });
}

/** Un « navigateur » : garde les cookies et envoie le jeton CSRF. */
export async function createClient(app: NestFastifyApplication) {
  const agent = request.agent(app.getHttpServer());
  const res = await agent.get('/api/admin/auth/csrf').expect(200);
  const csrfToken: string = res.body.csrfToken;
  const post = (url: string) =>
    agent.post(url).set('Origin', ORIGIN).set('X-CSRF-Token', csrfToken);
  return {
    agent,
    csrfToken,
    post,
    get: (url: string) => agent.get(url),
    login: (email: string, password = PASSWORD) =>
      post('/api/admin/auth/login').send({ email, password }),
  };
}

export function sessionToken(res: request.Response): string {
  const cookies = res.headers['set-cookie'] as unknown as string[];
  const match = cookies.join('\n').match(/admin_session=([^;]+)/);
  if (!match) {
    throw new Error('Pas de cookie de session');
  }
  return match[1];
}
