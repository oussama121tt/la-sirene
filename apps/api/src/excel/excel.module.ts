import { Module } from '@nestjs/common';
import { StockReadsService } from '../stock/stock-reads.service.js';
import { ExportsController, ImportsController } from './excel.controllers.js';
import { ExportsService } from './exports.service.js';
import { ImportsService } from './imports.service.js';

@Module({
  controllers: [ExportsController, ImportsController],
  providers: [ExportsService, ImportsService, StockReadsService],
})
export class ExcelModule {}
