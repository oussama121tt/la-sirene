import { NestFastifyApplication } from '@nestjs/platform-fastify';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createClient, createUser } from './admin-helpers.js';

/** Un administrateur connecté, avec les méthodes qui modifient. */
export async function adminClient(app: NestFastifyApplication) {
  const prisma = app.get(PrismaService);
  await prisma.adminUser.deleteMany();
  const user = await createUser(prisma, 'ADMIN');
  const client = await createClient(app);
  await client.login(user.email).expect(200);
  return {
    ...client,
    id: user.id,
    send: (method: 'post' | 'put' | 'patch' | 'delete', url: string) =>
      client.agent[method](url)
        .set('Origin', 'http://localhost:3002')
        .set('X-CSRF-Token', client.csrfToken),
  };
}
