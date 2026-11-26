// Création d'un administrateur. Réservé à la ligne de commande : aucun module
// HTTP n'importe ce fichier.
import { isEmail } from 'class-validator';
import { hashPassword, passwordError } from '../auth/password.js';
import type { PrismaClient } from '../generated/prisma/client.js';

export class AdminCreationError extends Error {}

export async function assertNoAdmin(
  prisma: PrismaClient,
  force: boolean,
): Promise<void> {
  if (!force && (await prisma.adminUser.count({ where: { role: 'ADMIN' } }))) {
    throw new AdminCreationError(
      'Un administrateur existe déjà. Relancer avec --force pour en créer un autre.',
    );
  }
}

export async function createAdmin(
  prisma: PrismaClient,
  input: { email: string; name: string; password: string; force?: boolean },
) {
  await assertNoAdmin(prisma, input.force ?? false);
  const email = input.email.trim().toLowerCase();
  const name = input.name.trim();
  if (!isEmail(email)) {
    throw new AdminCreationError('Adresse e-mail invalide.');
  }
  if (!name) {
    throw new AdminCreationError('Le nom est obligatoire.');
  }
  const error = passwordError(input.password);
  if (error) {
    throw new AdminCreationError(error);
  }
  if (await prisma.adminUser.findUnique({ where: { email } })) {
    throw new AdminCreationError('Un compte existe déjà avec cet e-mail.');
  }
  return prisma.adminUser.create({
    data: {
      email,
      name,
      role: 'ADMIN',
      passwordHash: await hashPassword(input.password),
    },
    select: { id: true, email: true, role: true },
  });
}
