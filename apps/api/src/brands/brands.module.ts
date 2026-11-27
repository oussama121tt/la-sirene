import { Module } from '@nestjs/common';
import {
  AdminBrandsController,
  BrandsController,
} from './brands.controllers.js';
import { BrandsService } from './brands.service.js';

@Module({
  controllers: [BrandsController, AdminBrandsController],
  providers: [BrandsService],
})
export class BrandsModule {}
