// Création d'un compte de l'équipe (administrateur ou employé). Réservé à la ligne de commande : aucun module
// HTTP n'importe ce fichier.
import { isEmail } from 'class-validator';
import { hashPassword, passwordError } from '../auth/password.js';
import type { PrismaClient } from '../generated/prisma/client.js';

export class AdminCreationError extends Error {}

export type TeamRole = 'ADMIN' | 'EMPLOYE';

/** « administrateur », « employé »… → le rôle ; vide = administrateur. */
export function parseRole(answer: string): TeamRole | null {
  const text = answer.trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  if (['', 'a', 'admin', 'administrateur'].includes(text)) return 'ADMIN';
  if (['e', 'employe', 'employee'].includes(text)) return 'EMPLOYE';
  return null;
}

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
  input: {
    email: string;
    name: string;
    password: string;
    /** Par défaut : administrateur. */
    role?: TeamRole;
    force?: boolean;
  },
) {
  const role = input.role ?? 'ADMIN';
  // Le garde-fou concerne les administrateurs : un employé se crée librement.
  if (role === 'ADMIN') {
    await assertNoAdmin(prisma, input.force ?? false);
  }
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
      role,
      passwordHash: await hashPassword(input.password),
    },
    select: { id: true, email: true, role: true },
  });
}
