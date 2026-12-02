import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { createHash } from 'node:crypto';
import { catchError, map, throwError } from 'rxjs';
import { NotFoundException } from '@nestjs/common';

@Injectable()
export class PublicCacheInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler) {
    const http = context.switchToHttp();
    const request = http.getRequest<{
      headers: { 'if-none-match'?: string };
    }>();
    const reply = http.getResponse<{
      header(name: string, value: string): void;
      code(status: number): void;
    }>();
    reply.header(
      'Cache-Control',
      'public, max-age=60, stale-while-revalidate=300',
    );
    return next.handle().pipe(
      map((body) => {
        const etag = `"${createHash('sha256').update(JSON.stringify(body)).digest('base64url')}"`;
        reply.header('ETag', etag);
        if (request.headers['if-none-match']?.split(/\s*,\s*/).includes(etag)) {
          reply.code(304);
          return undefined;
        }
        return body;
      }),
      catchError((error) => {
        // Une panne ou un refus ne doit rester dans aucun cache.
        reply.header(
          'Cache-Control',
          error instanceof NotFoundException
            ? 'public, max-age=30'
            : 'no-store',
        );
        return throwError(() => error);
      }),
    );
  }
}
