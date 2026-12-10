import { Module } from '@nestjs/common';
import { StockModule } from '../stock/stock.module.js';
import { AdminStatsController } from './admin-stats.controller.js';
import { AdminStatsService } from './admin-stats.service.js';
import { DailySalesService } from './daily-sales.service.js';
import { StatsExportService } from './stats-export.service.js';

@Module({
  imports: [StockModule],
  controllers: [AdminStatsController],
  providers: [AdminStatsService, DailySalesService, StatsExportService],
  exports: [DailySalesService],
})
export class StatsModule {}
