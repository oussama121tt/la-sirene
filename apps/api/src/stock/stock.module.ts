import { Global, Module } from '@nestjs/common';
import {
  ReconcileAlertsInterceptor,
  StockAlertsService,
} from './stock-alerts.service.js';
import { NotificationEmailsService } from './notification-emails.service.js';
import { NotificationsController } from './notifications.controller.js';
import { NotificationsService } from './notifications.service.js';
import { StockOperationsService } from './stock-operations.service.js';
import { StockReadsService } from './stock-reads.service.js';
import { StockController } from './stock.controller.js';

@Global()
@Module({
  controllers: [StockController, NotificationsController],
  providers: [
    StockReadsService,
    StockOperationsService,
    NotificationsService,
    StockAlertsService,
    NotificationEmailsService,
    ReconcileAlertsInterceptor,
  ],
  exports: [
    StockAlertsService,
    NotificationEmailsService,
    ReconcileAlertsInterceptor,
  ],
})
export class StockModule {}
