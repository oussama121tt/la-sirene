import { NestFastifyApplication } from '@nestjs/platform-fastify';
import { createAdmin, parseRole } from '../src/cli/create-admin.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createTestApp } from './create-test-app.js';

describe('admin:create (intégration)', () => {
  let app: NestFastifyApplication;
  let prisma: PrismaService;
  const input = {
    email: '  Premier@Example.COM ',
    name: 'Premier',
    password: 'Sirene2026',
  };

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    await prisma.adminUser.deleteMany();
  });

  afterAll(async () => {
    await prisma.adminUser.deleteMany();
    await app.close();
  });

  it('refuse un mot de passe qui ne respecte pas les règles', async () => {
    await expect(
      createAdmin(prisma, { ...input, password: 'abcdefgh' }),
    ).rejects.toThrow('au moins une lettre majuscule, au moins un chiffre');
    expect(await prisma.adminUser.count()).toBe(0);
  });

  it('crée le premier ADMIN, puis refuse sans --force', async () => {
    const admin = await createAdmin(prisma, input);
    expect(admin).toMatchObject({
      email: 'premier@example.com',
      role: 'ADMIN',
    });

    const second = { ...input, email: 'second@example.com' };
    await expect(createAdmin(prisma, second)).rejects.toThrow('--force');
    await createAdmin(prisma, { ...second, force: true });
    expect(await prisma.adminUser.count()).toBe(2);
  });

  it('crée un employé, sans --force même si un administrateur existe', async () => {
    const employee = await createAdmin(prisma, {
      email: 'employe@example.com',
      name: 'Employé',
      password: 'Sirene2026',
      role: 'EMPLOYE',
    });
    expect(employee.role).toBe('EMPLOYE');
  });

  it('comprend le rôle saisi', () => {
    for (const answer of ['', 'a', 'Administrateur', ' ADMIN ']) {
      expect(parseRole(answer)).toBe('ADMIN');
    }
    for (const answer of ['employé', 'Employe', 'e', ' EMPLOYÉ ']) {
      expect(parseRole(answer)).toBe('EMPLOYE');
    }
    expect(parseRole('support')).toBeNull();
  });
});
