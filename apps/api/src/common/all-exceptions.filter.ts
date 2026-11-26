import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { BaseExceptionFilter, HttpAdapterHost } from '@nestjs/core';

// Une erreur 500 ne renvoie jamais de détail au client : il va dans les logs.
// Les autres erreurs HTTP gardent le comportement normal de Nest.
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger('Exceptions');

  constructor(private readonly adapterHost: HttpAdapterHost) {}

  catch(exception: unknown, host: ArgumentsHost) {
    const status =
      exception instanceof HttpException
        ? exception.getStatus()
        : // Erreurs Fastify (corps trop gros, JSON invalide…).
          ((exception as { statusCode?: number } | null)?.statusCode ?? 500);
    const { httpAdapter } = this.adapterHost;

    const expected =
      status < 500 || (exception instanceof HttpException && status !== 500);
    if (expected) {
      new BaseExceptionFilter(httpAdapter).catch(exception, host);
      return;
    }

    this.logger.error(
      exception instanceof Error ? exception.stack : String(exception),
    );
    httpAdapter.reply(
      host.switchToHttp().getResponse(),
      { statusCode: 500, message: 'Erreur interne du serveur' },
      HttpStatus.INTERNAL_SERVER_ERROR,
    );
  }
}
