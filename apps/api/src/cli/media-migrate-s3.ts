// pnpm --filter api run media:migrate-s3
// Copie les images du disque local (UPLOAD_DIR) vers S3 (STORAGE_DRIVER=s3
// déjà configuré dans l'environnement). Idempotent : une clé déjà présente
// sur S3 n'est jamais retransmise, donc un second passage ne fait rien.
import { existsSync } from 'node:fs';
import { Env, validateEnv } from '../config/env.validation.js';
import { LocalStorageService } from '../media/local-storage.service.js';
import { S3StorageService } from '../media/s3-storage.service.js';

if (existsSync('.env')) {
  process.loadEnvFile('.env');
}

async function main() {
  const env: Env = validateEnv(process.env);
  if (env.STORAGE_DRIVER !== 's3') {
    throw new Error(
      'STORAGE_DRIVER doit valoir s3 dans l’environnement pour migrer vers S3.',
    );
  }
  // UPLOAD_DIR est facultative dans la configuration de l'API (inutile une
  // fois migré), mais ce script lit encore l'ancien dossier local : il la
  // lui faut, même si l'environnement de destination (S3) ne l'exige plus.
  if (!env.UPLOAD_DIR) {
    throw new Error(
      'UPLOAD_DIR doit désigner le dossier local à migrer vers S3.',
    );
  }
  const local = new LocalStorageService(env.UPLOAD_DIR);
  const s3 = new S3StorageService({
    endpoint: env.S3_ENDPOINT!,
    region: env.S3_REGION!,
    bucket: env.S3_BUCKET!,
    accessKeyId: env.S3_ACCESS_KEY_ID!,
    secretAccessKey: env.S3_SECRET_ACCESS_KEY!,
    forcePathStyle: env.S3_FORCE_PATH_STYLE,
  });
  await s3.ensureBucket();

  const [onDisk, onS3] = await Promise.all([local.list(), s3.list()]);
  const already = new Set(onS3.map((file) => file.key));
  const toCopy = onDisk.filter((file) => !already.has(file.key));

  console.log(
    `${onDisk.length} fichier(s) sur le disque, ${already.size} déjà sur S3, ${toCopy.length} à copier.`,
  );
  let copied = 0;
  for (const file of toCopy) {
    const content = await local.read(file.key);
    await s3.save(file.key, content);
    copied += 1;
    if (copied % 50 === 0) console.log(`${copied}/${toCopy.length}…`);
  }
  console.log(`Terminé : ${copied} fichier(s) copié(s) vers S3.`);
}

await main();
