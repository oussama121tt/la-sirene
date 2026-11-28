import { Module } from '@nestjs/common';
import { NotificationsController } from './notifications.controller.js';
import { NotificationsService } from './notifications.service.js';
import { StockOperationsService } from './stock-operations.service.js';
import { StockReadsService } from './stock-reads.service.js';
import { StockController } from './stock.controller.js';

@Module({
  controllers: [StockController, NotificationsController],
  providers: [StockReadsService, StockOperationsService, NotificationsService],
})
export class StockModule {}
