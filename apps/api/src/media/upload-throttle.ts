import { Throttle } from '@nestjs/throttler';

/** Envois d'images : 20 requêtes par minute et par IP, pour chaque route. */
export const UPLOAD_LIMIT = 20;

export const UploadThrottle = () =>
  Throttle({ default: { limit: UPLOAD_LIMIT, ttl: 60_000 } });
