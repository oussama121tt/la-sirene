import { plainToInstance, Transform, Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  Min,
  MinLength,
  validateSync,
  ValidateBy,
} from 'class-validator';
import { readFileSync } from 'node:fs';
import { isIP } from 'node:net';
import { resolve, sep } from 'node:path';

/**
 * Secrets acceptés aussi sous la forme « NOM_FILE » (chemin d'un fichier) :
 * convention Docker/Kubernetes, pour ne jamais écrire le secret dans
 * l'environnement du conteneur. Le fichier l'emporte s'il est présent.
 */
const FILE_SECRETS = [
  'DATABASE_URL',
  'MEILI_API_KEY',
  'REVALIDATE_SECRET',
  'SMTP_PASSWORD',
  'S3_ACCESS_KEY_ID',
  'S3_SECRET_ACCESS_KEY',
  'VALKEY_URL',
] as const;

export function resolveFileSecrets(
  config: Record<string, unknown>,
): Record<string, unknown> {
  const values = { ...config };
  for (const name of FILE_SECRETS) {
    const path = values[`${name}_FILE`];
    if (typeof path === 'string' && path.trim() !== '') {
      values[name] = readFileSync(path, 'utf8').trim();
    }
  }
  return values;
}

export function parseOrigins(value: string): string[] {
  return value.split(',').map((origin) => origin.trim());
}

/** Nombre de relais de confiance ; `true` (compatibilité) équivaut à 1. */
export function parseTrustProxy(value: string | undefined): number {
  if (value === 'true') return 1;
  return Number(value ?? 0) || 0;
}

// Une origine exacte : schéma + hôte + port, sans chemin ni joker.
function isOrigin(value: string): boolean {
  const url = URL.parse(value);
  return (
    url !== null &&
    ['http:', 'https:'].includes(url.protocol) &&
    url.origin === value
  );
}

function Check(
  name: string,
  validate: (value: string) => boolean,
  message: string,
) {
  return ValidateBy({
    name,
    validator: {
      validate: (value) => typeof value === 'string' && validate(value),
      defaultMessage: () => message,
    },
  });
}

export class Env {
  @Type(() => Number)
  @IsInt({ message: 'doit être un entier' })
  @Min(1, { message: 'doit être entre 1 et 65535' })
  @Max(65535, { message: 'doit être entre 1 et 65535' })
  PORT: number;

  @Check(
    'host',
    (v) => v === 'localhost' || isIP(v) !== 0,
    'doit être une adresse IP ou « localhost »',
  )
  HOST: string;

  @Matches(/^postgres(ql)?:\/\/.+/, {
    message: 'doit être une URL postgresql://',
  })
  DATABASE_URL: string;

  @Check(
    'httpUrl',
    (v) => ['http:', 'https:'].includes(URL.parse(v)?.protocol ?? ''),
    'doit être une URL http(s)',
  )
  MEILI_HOST: string;

  @IsString({ message: 'est obligatoire' })
  @MinLength(16, { message: 'doit contenir au moins 16 caractères' })
  MEILI_API_KEY: string;

  /** Nom de l'index de recherche (défaut « products »). */
  @IsOptional()
  @Matches(/^[A-Za-z0-9_-]{1,100}$/, {
    message: 'ne doit contenir que des lettres, chiffres, « _ » et « - »',
  })
  MEILI_INDEX?: string;

  @Check(
    'origins',
    (v) => parseOrigins(v).every(isOrigin),
    'doit être une liste d’origines séparées par des virgules, ex. http://localhost:3000 (sans « / » final ni « * »)',
  )
  CORS_ORIGINS: string;

  // Origines de l'administration, seules admises sur /api/admin/**.
  @Check(
    'origins',
    (v) => parseOrigins(v).every(isOrigin),
    'doit être une liste d’origines séparées par des virgules, ex. http://localhost:3002 (sans « / » final ni « * »)',
  )
  ADMIN_ORIGINS: string;

  // Dossier des images envoyées, hors du code source. Seulement avec
  // STORAGE_DRIVER=local (le défaut) : en S3, LocalStorageService ne sert
  // jamais et ce dossier n'existe pas (voir media.module.ts).
  @IsOptional()
  @Check(
    'uploadDir',
    (v) => {
      const path = resolve(v);
      return (
        v.trim() !== '' &&
        !['src', 'dist', 'prisma', 'test'].some((name) => {
          const code = resolve(name);
          return path === code || path.startsWith(code + sep);
        }) &&
        path !== resolve('.')
      );
    },
    'doit désigner un dossier à part, hors du code source',
  )
  UPLOAD_DIR?: string;

  @Check(
    'httpUrl',
    (v) => ['http:', 'https:'].includes(URL.parse(v)?.protocol ?? ''),
    'doit être une URL http(s)',
  )
  MEDIA_PUBLIC_URL: string;

  @Check(
    'httpUrl',
    (v) => ['http:', 'https:'].includes(URL.parse(v)?.protocol ?? ''),
    'doit être une URL http(s)',
  )
  BOUTIQUE_INTERNAL_URL: string;

  /**
   * Facultatif : plusieurs instances de la boutique (une par réplique), pour
   * que chacune régénère son propre cache ISR après un changement. Sans
   * cette variable, seule BOUTIQUE_INTERNAL_URL est prévenue.
   */
  @IsOptional()
  @Check(
    'origins',
    (v) => parseOrigins(v).every(isOrigin),
    'doit être une liste d’URL séparées par des virgules',
  )
  BOUTIQUE_INTERNAL_URLS?: string;

  /** URL publique de la boutique, pour les liens dans les e-mails au client. */
  @Check(
    'httpUrl',
    (v) => ['http:', 'https:'].includes(URL.parse(v)?.protocol ?? ''),
    'doit être une URL http(s)',
  )
  SITE_PUBLIC_URL: string;

  // Stockage des images : disque local (défaut, dev) ou S3 (MinIO, prod).
  @IsIn(['local', 's3'], { message: 'doit valoir local ou s3' })
  STORAGE_DRIVER: 'local' | 's3' = 'local';

  @IsOptional()
  @Check(
    'httpUrl',
    (v) => ['http:', 'https:'].includes(URL.parse(v)?.protocol ?? ''),
    'doit être une URL http(s)',
  )
  S3_ENDPOINT?: string;

  @IsOptional()
  @IsString()
  S3_REGION?: string = 'us-east-1';

  @IsOptional()
  @Matches(/^[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]$/, {
    message: 'doit être un nom de compartiment S3 valide',
  })
  S3_BUCKET?: string;

  @IsOptional()
  @IsString()
  S3_ACCESS_KEY_ID?: string;

  @IsOptional()
  @IsString()
  S3_SECRET_ACCESS_KEY?: string;

  // MinIO (et la plupart des S3 compatibles hors AWS) : style à chemin.
  @Transform(({ value }) => value === true || value === 'true')
  S3_FORCE_PATH_STYLE: boolean = true;

  // Limitation de débit partagée (Valkey/Redis). Absente : stockage en
  // mémoire, qui ne protège qu'une seule instance (voir README).
  @IsOptional()
  @Matches(/^rediss?:\/\/.+/, { message: 'doit être une URL redis(s)://' })
  VALKEY_URL?: string;

  // Confiance aux en-têtes X-Forwarded-* : nombre de relais de confiance
  // immédiatement devant cette API (0 = aucun). En production : 1, pour
  // Caddy seul (direct, ou via le relais de la boutique/l'admin, qui ne
  // s'ajoute pas lui-même à la chaîne). Jamais `true` : avec un nombre de
  // relais non précisé, l'adresse revendiquée par le client lui-même serait
  // crue au lieu de celle, plus à droite, que Caddy a réellement constatée.
  @Transform(({ value }) => (value === true ? 1 : parseTrustProxy(value)))
  @IsInt()
  @Min(0)
  TRUST_PROXY: number = 0;

  @IsIn(['fatal', 'error', 'warn', 'info', 'debug', 'trace'], {
    message: 'doit être fatal, error, warn, info, debug ou trace',
  })
  LOG_LEVEL: string = 'info';

  @IsString({ message: 'est obligatoire' })
  @MinLength(32, { message: 'doit contenir au moins 32 caractères' })
  REVALIDATE_SECRET: string;

  // Absent : « production », pour que les cookies soient Secure par défaut.
  @IsIn(['development', 'test', 'production'], {
    message: 'doit valoir development, test ou production',
  })
  NODE_ENV: string = 'production';

  // Sessions admin : 8 h au maximum, 30 min d'inactivité au maximum.
  @Type(() => Number)
  @IsInt({ message: 'doit être un entier' })
  @Min(1, { message: 'doit être entre 1 et 480' })
  @Max(480, { message: 'doit être entre 1 et 480' })
  SESSION_MAX_AGE_MINUTES: number = 480;

  @Type(() => Number)
  @IsInt({ message: 'doit être un entier' })
  @Min(1, { message: 'doit être entre 1 et 30' })
  @Max(30, { message: 'doit être entre 1 et 30' })
  SESSION_IDLE_MINUTES: number = 30;

  // Limitation de débit (facultatif).
  @Type(() => Number)
  @IsInt({ message: 'doit être un entier' })
  @Min(1, { message: 'doit être supérieur ou égal à 1' })
  THROTTLE_LIMIT: number = 100;

  @Type(() => Number)
  @IsInt({ message: 'doit être un entier' })
  @Min(1000, { message: 'doit être supérieur ou égal à 1000' })
  THROTTLE_TTL_MS: number = 60_000;

  // E-mails (nodemailer). En développement : Mailpit (docker compose), sans
  // identifiants. En production : le serveur SMTP réel (identifiants en .env).
  @IsString({ message: 'doit être une adresse de serveur' })
  SMTP_HOST: string = '127.0.0.1';

  @Type(() => Number)
  @IsInt({ message: 'doit être un entier' })
  @Min(1, { message: 'doit être entre 1 et 65535' })
  @Max(65535, { message: 'doit être entre 1 et 65535' })
  SMTP_PORT: number = 1025;

  // « true » : TLS dès la connexion (port 465).
  @Transform(({ value }) => value === true || value === 'true')
  SMTP_SECURE: boolean = false;

  @IsOptional()
  @IsString()
  SMTP_USER?: string;

  @IsOptional()
  @IsString()
  SMTP_PASSWORD?: string;

  @IsString({ message: 'doit être une adresse d’expéditeur' })
  MAIL_FROM: string = 'La Sirène <no-reply@la-sirene.tn>';

  // Plafonds d'envoi : au plus N e-mails par heure en tout, et par adresse et par jour.
  @Type(() => Number)
  @IsInt({ message: 'doit être un entier' })
  @Min(1, { message: 'doit être supérieur ou égal à 1' })
  EMAIL_LIMIT_PER_HOUR: number = 200;

  @Type(() => Number)
  @IsInt({ message: 'doit être un entier' })
  @Min(1, { message: 'doit être supérieur ou égal à 1' })
  EMAIL_LIMIT_PER_ADDRESS_PER_DAY: number = 10;

  // Administration : par utilisateur connecté, toutes routes confondues.
  @Type(() => Number)
  @IsInt({ message: 'doit être un entier' })
  @Min(1, { message: 'doit être supérieur ou égal à 1' })
  USER_THROTTLE_LIMIT: number = 300;

  // Plafond d'ensemble par IP sur l'administration (équipe entière).
  @Type(() => Number)
  @IsInt({ message: 'doit être un entier' })
  @Min(1, { message: 'doit être supérieur ou égal à 1' })
  ADMIN_IP_THROTTLE_LIMIT: number = 1500;
}

export function validateEnv(rawConfig: Record<string, unknown>): Env {
  const config = resolveFileSecrets(rawConfig);
  const values = { ...config };
  // Les workflows/tests hérités peuvent créer .env.test eux-mêmes. Leurs
  // seules valeurs absentes reçoivent des URL locales et un secret jetable.
  if (values.NODE_ENV === 'test') {
    values.MEDIA_PUBLIC_URL ??= 'http://localhost:3001';
    values.BOUTIQUE_INTERNAL_URL ??= 'http://localhost:3000';
    values.SITE_PUBLIC_URL ??= 'http://localhost:3000';
    values.REVALIDATE_SECRET ??= 'test_only_revalidation_secret_0123456789';
  }
  const env = plainToInstance(Env, values);
  const errors = validateSync(env);
  // On ne cite jamais les valeurs reçues : elles peuvent être secrètes.
  const lines = errors.map((error) => {
    const reason =
      config[error.property] === undefined
        ? 'variable manquante'
        : Object.values(error.constraints ?? {})[0];
    return `  - ${error.property} : ${reason}`;
  });
  if (env.STORAGE_DRIVER === 's3') {
    for (const name of ['S3_ENDPOINT', 'S3_BUCKET', 'S3_ACCESS_KEY_ID', 'S3_SECRET_ACCESS_KEY'] as const) {
      if (!env[name]) lines.push(`  - ${name} : variable manquante (obligatoire avec STORAGE_DRIVER=s3)`);
    }
  } else if (!env.UPLOAD_DIR) {
    lines.push('  - UPLOAD_DIR : variable manquante (obligatoire avec STORAGE_DRIVER=local)');
  }
  if (lines.length > 0) {
    throw new Error(
      `Configuration invalide, l'API refuse de démarrer (voir apps/api/.env.example) :\n${lines.join('\n')}`,
    );
  }
  return env;
}
