// Réconciliation des alertes de stock : au démarrage, toutes les heures et
// après les écritures de produits (voir ReconcileAlertsInterceptor).
import {
  CallHandler,
  ExecutionContext,
  Injectable,
  Logger,
  NestInterceptor,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { mergeMap, type Observable } from 'rxjs';
import { PrismaService } from '../prisma/prisma.service.js';
import { StockService } from './stock.service.js';

const EVERY_MS = 60 * 60_000;

@Injectable()
export class StockAlertsService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(StockAlertsService.name);
  private timer: ReturnType<typeof setInterval> | undefined;

  constructor(private readonly prisma: PrismaService) {}

  onModuleInit() {
    // Les tests la lancent eux-mêmes.
    if (process.env.NODE_ENV === 'test') {
      return;
    }
    this.timer = setInterval(() => void this.reconcile(), EVERY_MS);
    this.timer.unref();
    void this.reconcile();
  }

  onModuleDestroy() {
    clearInterval(this.timer);
  }

  /** Ne lève jamais : une panne ne doit pas faire échouer l'appelant. */
  async reconcile() {
    try {
      return await StockService.reconcileAlerts(this.prisma);
    } catch (error) {
      this.logger.error(
        'Réconciliation des alertes de stock impossible.',
        error instanceof Error ? error.stack : String(error),
      );
      return null;
    }
  }
}

/**
 * Après une écriture réussie (création, modification, publication, import),
 * remet les alertes d'accord avant de répondre : le compteur de la cloche est
 * juste dès la réponse.
 */
@Injectable()
export class ReconcileAlertsInterceptor implements NestInterceptor {
  constructor(private readonly alerts: StockAlertsService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const method = context
      .switchToHttp()
      .getRequest<{ method: string }>().method;
    return next.handle().pipe(
      mergeMap(async (body: unknown) => {
        if (method !== 'GET') {
          await this.alerts.reconcile();
        }
        return body;
      }),
    );
  }
}
