// Réconciliation des alertes de stock : après les écritures de produits (voir
// ReconcileAlertsInterceptor) et toutes les heures par le worker (jobs/).
import {
  CallHandler,
  ExecutionContext,
  Injectable,
  Logger,
  NestInterceptor,
} from '@nestjs/common';
import { mergeMap, type Observable } from 'rxjs';
import { PrismaService } from '../prisma/prisma.service.js';
import { StockService } from './stock.service.js';

@Injectable()
export class StockAlertsService {
  private readonly logger = new Logger(StockAlertsService.name);

  constructor(private readonly prisma: PrismaService) {}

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
