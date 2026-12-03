// pnpm --filter api admin:create [--force]  (administrateur ou employé)
import { PrismaPg } from '@prisma/adapter-pg';
import { existsSync } from 'node:fs';
import { PrismaClient } from '../generated/prisma/client.js';
import {
  AdminCreationError,
  assertNoAdmin,
  createAdmin,
  parseRole,
} from './create-admin.js';
import { ask } from './prompt.js';

if (existsSync('.env')) {
  process.loadEnvFile('.env');
}

async function main(prisma: PrismaClient) {
  const force = process.argv.includes('--force');
  if (!process.stdin.isTTY) {
    throw new AdminCreationError(
      'À lancer dans un terminal interactif : le mot de passe est saisi masqué.',
    );
  }
  const answer = await ask(
    'Rôle : administrateur ou employé ? [administrateur] ',
  );
  const role = parseRole(answer);
  if (!role) {
    throw new AdminCreationError(
      'Rôle inconnu : « administrateur » ou « employé ».',
    );
  }
  // Avant les autres questions, pour ne rien faire saisir pour rien.
  if (role === 'ADMIN') {
    await assertNoAdmin(prisma, force);
  }

  const email = await ask('E-mail : ');
  const name = await ask('Nom : ');
  const password = await ask(
    'Mot de passe (8 caractères minimum, une majuscule, un chiffre) : ',
    { hidden: true },
  );
  const confirmation = await ask('Confirmer le mot de passe : ', {
    hidden: true,
  });
  if (password !== confirmation) {
    throw new AdminCreationError('Les deux mots de passe diffèrent.');
  }
  const admin = await createAdmin(prisma, {
    email,
    name,
    password,
    role,
    force,
  });
  console.log(
    `${role === 'ADMIN' ? 'Administrateur' : 'Employé'} créé : ${admin.email}`,
  );
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
  errorFormat: 'minimal',
});
try {
  await main(prisma);
} catch (error) {
  console.error(
    error instanceof AdminCreationError
      ? error.message
      : `Échec : ${error instanceof Error ? error.message : String(error)}`,
  );
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
