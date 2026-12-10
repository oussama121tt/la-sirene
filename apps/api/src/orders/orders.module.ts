import { Module } from '@nestjs/common';
import { AccountModule } from '../account/account.module.js';
import { OrdersController } from './orders.controller.js';
import { OrdersService } from './orders.service.js';

@Module({
  imports: [AccountModule],
  controllers: [OrdersController],
  providers: [OrdersService],
})
export class OrdersModule {}
